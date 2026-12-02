import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire("/app/package.json");

const { fetch, Agent, EnvHttpProxyAgent, getGlobalDispatcher } = require("undici");

const limit = process.argv.includes("--baseline") ? 16_384 : 32_768;

assert.equal(http.maxHeaderSize, limit);

console.log({
  node: process.version,
  cobalt: require("./package.json").version,
  undici: require("undici/package.json").version,
  youtubei: require("youtubei.js/package.json").version,
  maxHeaderSize: http.maxHeaderSize,
});

const server = http.createServer((request, response) => {
  response.setHeader("x-large", "a".repeat(Number(request.url.slice(1))));
  response.end("ok");
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

try {
  for (const [name, transport, dispatcher] of [
    ["node fetch", globalThis.fetch, undefined],
    ["undici fetch", fetch, undefined],
    ["Agent", fetch, new Agent()],
    ["EnvHttpProxyAgent", fetch, new EnvHttpProxyAgent()],
  ]) {
    try {
      for (const size of [1_024, 24_576, 40_960, 1_024]) {
        const read = async () => {
          const response = await transport(`http://127.0.0.1:${server.address().port}/${size}`, {
            dispatcher,
            signal: AbortSignal.timeout(5_000),
          });

          return response.text();
        };

        if (size > limit) {
          await assert.rejects(read, (error) => error.cause?.code === "UND_ERR_HEADERS_OVERFLOW");
        } else {
          assert.equal(await read(), "ok");
        }

        console.log(`${name}: ${size} bytes ${size > limit ? "rejected" : "accepted"}`);
      }
    } finally {
      await dispatcher?.close();
    }
  }
} finally {
  await getGlobalDispatcher().close();
  await new Promise((resolve) => server.close(resolve));
}
