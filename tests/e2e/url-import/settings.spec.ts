import type { Page } from "@playwright/test";
import {
  captureDownload,
  expectLosslessAudio,
  inspectAudio,
  unzipDownload,
} from "../support/audio";
import { expectDownloadName, test } from "../support/test";
import {
  cobaltRequests,
  downloadTrackButton,
  field,
  importUrl,
  mp3BitrateKbps,
  notifications,
  streamFixture,
  useSettings,
  waitForTrackReady,
  expect,
  SETTLE_TIMEOUT,
} from "./helpers";

const openImportSettings = async (page: Page) => {
  await page.getByRole("button", { name: "settings" }).click();
  await expect(page.getByRole("heading", { name: "importing" })).toBeVisible();
};

const backToWorkspace = (page: Page) =>
  page.getByRole("button", { name: "back to workspace" }).click();

test("converts imports to mp3 at the bitrate chosen in settings", async ({ page, upstreams }) => {
  const video = await upstreams.youtube.video({
    title: "Low Bitrate",
    author: "Squeezer",
    cover: null,
  });

  await page.goto("/");
  await openImportSettings(page);
  await page.getByRole("button", { name: "mp3 bitrate, 320 kbps" }).click();
  await page
    .getByRole("group", { name: "mp3 bitrate" })
    .getByRole("button", { name: "128 kbps" })
    .click();
  await expect(page.getByRole("button", { name: "mp3 bitrate, 128 kbps" })).toBeVisible();
  await backToWorkspace(page);

  await importUrl(page, video.url);
  await waitForTrackReady(page);
  const exported = await captureDownload(page, () => downloadTrackButton(page).click());
  expectDownloadName(exported, "Low Bitrate.mp3");
  expect(mp3BitrateKbps(exported.bytes)).toBe(128);
  expect((await inspectAudio(exported)).metadata).toMatchObject({
    title: "Low Bitrate",
    artist: "Squeezer",
  });
  const requests = await cobaltRequests(upstreams);
  expect(requests[0]).not.toHaveProperty("youtubeVideoCodec");
  expect(requests).toEqual([
    expect.objectContaining({ url: video.url, audioFormat: "mp3", audioBitrate: "128" }),
  ]);
});

test("keeps the original provider audio when best compatible is chosen", async ({
  page,
  upstreams,
}) => {
  const video = await upstreams.youtube.video({
    title: "Original Video",
    audio: "m4a",
    cover: null,
  });

  const track = await upstreams.soundcloud.track({ title: "Original Track", author: "Cloud" });

  await page.goto("/");
  await openImportSettings(page);
  await page.getByRole("button", { name: "download format, mp3" }).click();
  const formats = page.getByRole("group", { name: "download format" });
  await expect(
    formats.getByText(
      "keeps the original audio without converting it, usually opus from youtube and m4a from soundcloud.",
    ),
  ).toBeVisible();
  await formats.getByRole("button", { name: /^best compatible/u }).click();
  await expect(
    page.getByRole("button", { name: "download format, best compatible" }),
  ).toBeVisible();
  await backToWorkspace(page);

  await importUrl(page, video.url);
  await waitForTrackReady(page);
  const youtubeFile = await captureDownload(page, () => downloadTrackButton(page).click());
  expectDownloadName(youtubeFile, "Original Video.m4a");
  expect((await inspectAudio(youtubeFile)).metadata.title).toBe("Original Video");
  await expectLosslessAudio(youtubeFile, streamFixture("m4a"));

  await importUrl(page, track.url);
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Original Track");
  await waitForTrackReady(page);
  const soundcloudFile = await captureDownload(page, () => downloadTrackButton(page).click());
  expectDownloadName(soundcloudFile, "Original Track.m4a");
  const soundcloudAudio = await inspectAudio(soundcloudFile);
  expect(soundcloudAudio.format).toBe("m4a");
  expect(soundcloudAudio.metadata).toMatchObject({ title: "Original Track", artist: "Cloud" });
  expect(soundcloudAudio.metadata.picture).toHaveLength(1);
  await expectLosslessAudio(soundcloudFile, streamFixture("m4a"));

  expect((await cobaltRequests(upstreams)).map((request) => request.audioFormat)).toEqual(["best"]);
  expect(await upstreams.calls({ route: "soundcloud.segment" })).toHaveLength(4);
});

test("downloads a single right after import when the setting is on", async ({
  page,
  context,
  upstreams,
}) => {
  await useSettings(context, { downloadAfterImport: true });

  const video = await upstreams.youtube.video({
    title: "Instant Song",
    author: "Hurry",
    cover: null,
  });

  await page.goto("/");
  await openImportSettings(page);
  await expect(
    page.getByRole("checkbox", { name: /start download immediately after import/u }),
  ).toBeChecked();
  await backToWorkspace(page);

  const exported = await captureDownload(page, () => importUrl(page, video.url));
  expectDownloadName(exported, "Instant Song.mp3");
  expect((await inspectAudio(exported)).metadata).toMatchObject({
    title: "Instant Song",
    artist: "Hurry",
  });
});

test("downloads an album right after import even when its cover cannot be imported", async ({
  page,
  context,
  upstreams,
}) => {
  await useSettings(context, { downloadAfterImport: true });

  const playlist = await upstreams.youtube.playlist({
    title: "Coverless",
    author: "Mixer",
    videos: [
      { title: "Coverless One", cover: null },
      { title: "Coverless Two", cover: null },
    ],
  });

  await page.goto("/");

  const archive = await captureDownload(page, async () => {
    await importUrl(page, playlist.url);
    await expect(notifications(page).getByText("cover art was not imported")).toBeVisible();
    await expect(
      notifications(page).getByText(
        "the tracks were imported without cover art. upload a jpeg or png manually.",
      ),
    ).toBeVisible();
  });

  await expect(page.getByText("downloaded 2/2", { exact: true })).toBeVisible(SETTLE_TIMEOUT);

  expect(archive.filename).toMatch(/\.zip$/u);
  const entries = unzipDownload(archive);
  expect(entries.map((entry) => entry.filename).sort()).toEqual([
    "Coverless/Coverless One.mp3",
    "Coverless/Coverless Two.mp3",
  ]);

  for (const [index, entry] of entries
    .toSorted((left, right) => left.filename.localeCompare(right.filename))
    .entries()) {
    const { metadata } = await inspectAudio(entry);
    expect(metadata).toMatchObject({ album: "Coverless", trackNumber: index + 1 });
    expect(metadata.picture).toHaveLength(0);
  }
});

test("cleans up a new import's title automatically when the setting is on, with undo", async ({
  page,
  context,
  upstreams,
}) => {
  await useSettings(context, { autoCleanUpTitles: true });

  const video = await upstreams.youtube.video({
    title: "Tidy - Neat Song (Official Audio)",
    author: "Tidy",
    cover: null,
  });

  await page.goto("/");
  await page.getByRole("button", { name: "settings" }).click();
  await page
    .getByRole("navigation", { name: "settings sections" })
    .getByRole("button", { name: "editing", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: /clean up track titles automatically/u }),
  ).toBeChecked();
  await backToWorkspace(page);

  await importUrl(page, video.url);
  await waitForTrackReady(page);

  const title = field(page, "title");

  const cleaned = notifications(page)
    .getByRole("listitem")
    .filter({ hasText: "cleaned up 1 new track" });

  await expect(cleaned).toBeVisible();
  await expect(title).toHaveValue("Neat Song");
  await expect(notifications(page).getByText(/could be cleaned up/u)).toHaveCount(0);

  await cleaned.getByRole("button", { name: "undo" }).click();
  await expect(title).toHaveValue("Tidy - Neat Song (Official Audio)");
  await expect(downloadTrackButton(page)).toBeEnabled();
  await expect(notifications(page).getByText(/could be cleaned up/u)).toHaveCount(0);

  await title.fill("Tidy - Neat Song (Lyrics)");
  await title.blur();
  await expect(title).toHaveValue("Tidy - Neat Song (Lyrics)");
  await expect(
    notifications(page).getByRole("listitem").filter({ hasText: "cleaned up" }),
  ).toHaveCount(1);
});

test("downloads cleaned up titles when automatic cleanup and download after import are both on", async ({
  page,
  context,
  upstreams,
}) => {
  await useSettings(context, { autoCleanUpTitles: true, downloadAfterImport: true });

  const video = await upstreams.youtube.video({
    title: "Tidy - Quick Song (Official Audio)",
    author: "Tidy",
    cover: null,
  });

  await page.goto("/");

  const exported = await captureDownload(page, () => importUrl(page, video.url));
  expectDownloadName(exported, "Quick Song.mp3");
  expect((await inspectAudio(exported)).metadata).toMatchObject({
    title: "Quick Song",
    artist: "Tidy",
  });
});
