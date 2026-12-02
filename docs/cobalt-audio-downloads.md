# Cobalt audio downloads

Tagium sends browser download requests through its own `/api/cobalt/audio` endpoint. The server
uses Cobalt only as a download proxy; metadata processing stays local in the browser. SoundCloud
sets are resolved by Tagium and imported track by track as one album.

The editor doesn't use Cobalt for SoundCloud. `/api/soundcloud-stream` resolves the track and its
`aac_*` HLS playlist on the Worker (api-v2 has no CORS), and the browser downloads the init
segment, media segments and artwork straight from SoundCloud's CDN, which allows any origin. It
joins the fMP4 segments, then remuxes them to m4a or encodes mp3 with the same libav worker.
The playlist URL expires within minutes, so the Worker reads it immediately and returns the
segment URLs, which last about two hours. Tagium Save still downloads SoundCloud through Cobalt,
which is why `cobalt-soundcloud.mjs` and the m4a ffmpeg patch stay in the Cobalt image.

Because SoundCloud downloads never reach Fly, they don't share Cobalt's limits. The browser runs
six SoundCloud downloads at a time (three for Cobalt), with its own slot pool and no tunnel-start
spacing, and `/api/soundcloud-stream` uses `SOUNDCLOUD_SESSION_RATE_LIMITER` (60/min) and
`SOUNDCLOUD_CLIENT_RATE_LIMITER` (120/min) instead of the Cobalt limiters.

## Production topology

`fly.cobalt.toml` deploys the pinned Cobalt image behind `cobalt-machine-proxy.mjs`. The wrapper
listens publicly on port 9000, runs Cobalt on `127.0.0.1:9001`, and adds
`X-Cobalt-Machine-Id` when Fly exposes `FLY_MACHINE_ID`.

Two URLs serve different purposes:

- Cobalt's `API_URL` must be its public Fly URL so generated tunnel URLs are reachable.
- Tagium's `COBALT_API_URL` points the Cloudflare Worker at that Cobalt deployment.

Store `COBALT_API_KEY` and `COBALT_MACHINE_AFFINITY_SECRET` as Cloudflare secrets. The latter signs
machine-bound tunnel URLs before Tagium sends them to a browser. Production requests are
same-origin, so `COBALT_ALLOWED_ORIGIN` should remain unset; this also lets isolated preview URLs
use the same deployment without pretending to be production.

Deploy with:

```sh
flyctl deploy --config fly.cobalt.toml
```

### YouTube response header overflow

Production sets `NODE_OPTIONS=--max-http-header-size=32768` in `fly.cobalt.toml`.
The wrapper passes its environment to the Cobalt child. Neither the pinned base image nor the
previous deployment configuration sets `NODE_OPTIONS`; preserve any additional runtime options
when applying this setting. Inspect the live Machine environment and Fly secret names before
merging: a secret named `NODE_OPTIONS` would override the configuration.

The pinned base digest `da74e9ae6221fd5b0dbdd24a0c3893ec140c4e8a067dd8cec59f0569e5883425`
contains Cobalt 11.7.1 at commit `df90872a17c751f9967d1e55174f0369901f65e2`, Node 24.22.1,
undici 6.24.1 and youtubei.js 17.0.1. This undici version defaults its client limit to
`maxHeaderSize || http.maxHeaderSize`, so the Node flag also raises its outbound header limit.
No Cobalt source patch or `HTTP_MAX_HEADER_SIZE` environment variable is needed for this image.
This addresses `UND_ERR_HEADERS_OVERFLOW`, not YouTube IP blocks or empty media streams.

Reproduce against the pinned runtime, without external networking or provider requests:

```sh
cobalt_image=$(awk '/^FROM / { print $2; exit }' Dockerfile.cobalt)
docker run --rm --network none --entrypoint node \
  -v "$PWD/scripts/verify-cobalt-headers.mjs:/tmp/verify.mjs:ro" \
  "$cobalt_image" /tmp/verify.mjs --baseline
docker run --rm --network none --entrypoint node \
  -e NODE_OPTIONS=--max-http-header-size=32768 \
  -v "$PWD/scripts/verify-cobalt-headers.mjs:/tmp/verify.mjs:ro" \
  "$cobalt_image" /tmp/verify.mjs
```

The check exercises Node fetch, undici fetch, Agent and EnvHttpProxyAgent against a loopback HTTP
server. A 24 KiB response header fails at the baseline 16 KiB limit and succeeds at 32 KiB;
40 KiB still fails, and a small response works after the rejected responses. Repeat this check whenever
changing the base image. These are parser tests, not real YouTube import verification.

`.github/workflows/ci.yaml` automatically deploys Cobalt changes on `main` with `flyctl deploy`
after verification, then runs the Live smoke workflow. PR checks do not deploy production or run
this private-image check. Before merging a header-limit change, confirm Fly access, preserve the
existing Machine and its runtime options, and verify that deployment will update it in place.
Do not replace or destroy Machine `080336df2d36e8` for this change. After deployment, check readiness,
resolve and download YouTube audio from inside that Machine, and confirm Live smoke passes.
Never run provider requests from the home-network development machine.

### YouTube login required

YouTube blocks some Fly egress IPs with `LOGIN_REQUIRED` ("sign in to confirm you're not a bot"),
which Cobalt reports as `error.api.youtube.login`. The egress IP belongs to the Fly host, so
restarting or suspending the Machine keeps the blocked IP, and no innertube client gets past it.
To confirm, run real resolves from the Machine with a Machines API exec: POST
`{"url":"https://www.youtube.com/watch?v=<id>","downloadMode":"audio"}` to Cobalt on
`http://127.0.0.1:9001/` for several videos, authenticating with the first key from
`API_KEY_URL`. A blocked IP returns `error.api.youtube.login` for most of them. Don't rely on the
plain watch page: a heavily blocked IP gets `"playabilityStatus":{"status":"LOGIN_REQUIRED"` there,
but a partly blocked one serves `OK` while Cobalt's resolves still fail. Get the egress IP from
`https://api.ipify.org` in the same exec.

To recover, clone the Machine's config into a new Machine in the same region, which usually lands
on another host. Repeat the resolve check on the new Machine and retry if it is still blocked;
blocks can cover a whole /24, so a new host in the same range doesn't help. In lax,
`89.187.186.0/24` and `216.246.104.0/24` were both blocked in October 2026; destroy clones that land
there without testing. Once the new Machine passes its health check, stop and destroy the old one.
`flyctl deploy` updates Machines in place, so later deploys keep the new IP.

A `YOUTUBE_SESSION_SERVER` ([yt-session-generator](https://github.com/imputnet/yt-session-generator))
doesn't help here. Cobalt only uses its tokens for iOS video above 1080p, and audio downloads with
`TV_SIMPLY` mint their own PO tokens. The generator also has to run from the blocked IP to mint
tokens that pass there, so a separate Fly app wouldn't work either.

## Preview topology

Alchemy preview stages don't share production Cobalt. `alchemy.run.ts` deploys
`tagium-cobalt-<stage>` from `Dockerfile.cobalt` with the same machine settings as
`fly.cobalt.toml`. It deploys blue/green: Alchemy health-checks a new machine set, then cordons
each old machine and waits up to its 300-second SIGTERM drain before destroying it, so in-flight
tunnels finish. Machine ids change on every deploy, which is safe because tunnel URLs never
outlive their Cobalt process. Each stage generates its own Cobalt API key. Cobalt reads it through
`API_KEY_URL` as a `data:` URL, `API_AUTH_REQUIRED=1` rejects unauthenticated requests, and the
Worker gets the same key as `COBALT_API_KEY`. Set `COBALT_MACHINE_COUNT` to deploy more than one
machine, for example to exercise machine affinity.

## Scaling invariant

Cobalt tunnel URLs are process-local. A resolve response from one Fly Machine can therefore point
at a tunnel that exists only on that Machine. Do not scale beyond one Machine unless either:

- the wrapper emits `X-Cobalt-Machine-Id` and Tagium can route tunnel requests with
  `Fly-Force-Instance-Id`; or
- tunnel artifacts live in durable shared storage.

Without one of those guarantees, multiple Machines cause intermittent download failures.

## Capacity model

Capacity is intentionally controlled at three layers:

1. The browser queue provides progress, ETA, and cancellation for a user's playlist.
2. The Fly wrapper separately limits resolve and tunnel concurrency, queues short shared bursts,
   and returns a fast Cobalt-shaped `503` when saturated.
3. Cobalt's native rate limits remain high abuse backstops.

Resolve and tunnel limits are separate because one download produces one resolve request plus one
or two tunnel fetches for audio and cover art. Cobalt's native limits are not per Tagium user:
requests arrive through shared server infrastructure and may share the same API-key or IP identity.
Tune the wrapper controls in `fly.cobalt.toml`, not the browser queue, when Machine capacity changes.

## Load testing

Run the checked-in load tester only against a disposable Fly clone:

```sh
flyctl apps create tagium-cobalt-loadtest
flyctl deploy --config fly.cobalt.toml --app tagium-cobalt-loadtest \
  --env API_URL=https://tagium-cobalt-loadtest.fly.dev/
bun run load-test:cobalt -- --target https://tagium-cobalt-loadtest.fly.dev
flyctl apps destroy tagium-cobalt-loadtest
```

Never target the production Cobalt deployment. The script deliberately exercises real provider
downloads and increasing concurrency; use its curated URL list or an explicitly supplied safe list.
It refuses the production origin and aborts before fetching any tunnel whose origin differs from
the disposable target. Keep the explicit `API_URL` override: without it, the shared production Fly
configuration would make the clone return production tunnel URLs.
