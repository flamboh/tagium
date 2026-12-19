import { Effect, Option, Schema } from "effect";
import type { KeyNotation } from "@/features/analysis/musicalKey";
import type { AudioDownloadBitrate, AudioDownloadFormat } from "@/features/import/cobaltAudio";
import type { AppSettings } from "@/features/library/types";

export const AUDIO_BITRATE_OPTIONS = [
  "320",
  "256",
  "128",
  "96",
  "64",
] as const satisfies readonly AudioDownloadBitrate[];

export const AUDIO_FORMAT_OPTIONS = [
  "best",
  "mp3",
] as const satisfies readonly AudioDownloadFormat[];

export const KEY_NOTATION_OPTIONS = [
  "standard",
  "camelot",
  "both",
] as const satisfies readonly KeyNotation[];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  syncTrackNumbers: true,
  syncFilenames: true,
  audioBitrate: "320",
  audioFormat: "mp3",
  applySoundCloudAlbumCoverToTracks: true,
  downloadAfterImport: false,
  autoCleanUpTitles: false,
  advancedMetadata: false,
  djAnalysis: false,
  keyNotation: "standard",
  findLyrics: false,
  metadataLinks: {
    singleAlbum: true,
    artist: true,
    year: true,
    genre: true,
    artwork: true,
    albumArtist: true,
  },
};

export const APP_SETTINGS_STORAGE_KEY = "tagium:app-settings";

const booleanWithDefault = (value: boolean) =>
  Schema.Boolean.pipe(
    Schema.catchDecoding(() => Effect.succeed(Option.some(value))),
    Schema.withDecodingDefaultKey(Effect.succeed(value)),
  );

const storedAppSettingsSchema = Schema.Struct({
  syncTrackNumbers: booleanWithDefault(DEFAULT_APP_SETTINGS.syncTrackNumbers),
  syncFilenames: booleanWithDefault(DEFAULT_APP_SETTINGS.syncFilenames),
  audioBitrate: Schema.Literals(AUDIO_BITRATE_OPTIONS).pipe(
    Schema.catchDecoding(() => Effect.succeed(Option.some(DEFAULT_APP_SETTINGS.audioBitrate))),
    Schema.withDecodingDefaultKey(Effect.succeed(DEFAULT_APP_SETTINGS.audioBitrate)),
  ),
  audioFormat: Schema.Literals(AUDIO_FORMAT_OPTIONS).pipe(
    Schema.catchDecoding(() => Effect.succeed(Option.some(DEFAULT_APP_SETTINGS.audioFormat))),
    Schema.withDecodingDefaultKey(Effect.succeed(DEFAULT_APP_SETTINGS.audioFormat)),
  ),
  applySoundCloudAlbumCoverToTracks: booleanWithDefault(
    DEFAULT_APP_SETTINGS.applySoundCloudAlbumCoverToTracks,
  ),
  downloadAfterImport: booleanWithDefault(DEFAULT_APP_SETTINGS.downloadAfterImport),
  autoCleanUpTitles: booleanWithDefault(DEFAULT_APP_SETTINGS.autoCleanUpTitles),
  advancedMetadata: booleanWithDefault(DEFAULT_APP_SETTINGS.advancedMetadata),
  djAnalysis: booleanWithDefault(DEFAULT_APP_SETTINGS.djAnalysis),
  keyNotation: Schema.Literals(KEY_NOTATION_OPTIONS).pipe(
    Schema.catchDecoding(() => Effect.succeed(Option.some(DEFAULT_APP_SETTINGS.keyNotation))),
    Schema.withDecodingDefaultKey(Effect.succeed(DEFAULT_APP_SETTINGS.keyNotation)),
  ),
  findLyrics: booleanWithDefault(DEFAULT_APP_SETTINGS.findLyrics),
  metadataLinks: Schema.Struct({
    singleAlbum: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.singleAlbum),
    artist: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.artist),
    year: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.year),
    genre: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.genre),
    artwork: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.artwork),
    albumArtist: booleanWithDefault(DEFAULT_APP_SETTINGS.metadataLinks.albumArtist),
  }).pipe(
    Schema.catchDecoding(() => Effect.succeed(Option.some(DEFAULT_APP_SETTINGS.metadataLinks))),
    Schema.withDecodingDefaultKey(Effect.succeed(DEFAULT_APP_SETTINGS.metadataLinks)),
  ),
});

const decodeStoredAppSettings = Schema.decodeUnknownSync(storedAppSettingsSchema);

export const loadAppSettings = (storage?: Pick<Storage, "getItem">): AppSettings => {
  try {
    const targetStorage = storage ?? localStorage;
    const storedSettings = targetStorage.getItem(APP_SETTINGS_STORAGE_KEY);

    if (storedSettings === null) return DEFAULT_APP_SETTINGS;

    return {
      ...DEFAULT_APP_SETTINGS,
      ...decodeStoredAppSettings(JSON.parse(storedSettings)),
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
};

export const saveAppSettings = (settings: AppSettings, storage?: Pick<Storage, "setItem">) => {
  try {
    const targetStorage = storage ?? localStorage;
    targetStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(settings));

    return true;
  } catch {
    return false;
  }
};
