import type { AudioDownloadBitrate, AudioDownloadFormat } from "@/features/import/cobaltAudio";
import type { KeyNotation } from "@/features/analysis/musicalKey";
import type { AudioMetadata, MetadataPatch } from "@/features/audio/metadata";
import type { AudioFormat } from "@/features/audio/metadataEngine/types";

export type { AudioMetadata, MetadataPatch } from "@/features/audio/metadata";

export interface SharePublication {
  slug: string;
  url: string;
  expiresAt: string;
  publishedFingerprint: string;
  status: "active" | "stopped";
}

/** Fractions (0–1) of the source audio kept on export. */
export interface TrackClip {
  start: number;
  end: number;
}

export interface TagiumFile {
  id: string;
  format?: AudioFormat;
  file?: File;
  originalFile?: File;
  sourceImportKey?: string;
  status: "pending" | "saved" | "error";
  downloadStatus: "downloading" | "ready" | "error" | "canceled";
  downloadError?: string;
  downloadRequest?: {
    sourceUrl: string;
    audioBitrate: AudioDownloadBitrate;
    audioFormat: AudioDownloadFormat;
    importId?: string;
    trackIndex?: number;
    year?: number;
    fallbackYear?: number;
    singleAlbum?: boolean;
  };
  pendingMetadataPatch?: MetadataPatch;
  // Compatibility for UI/status consumers that still render a buffered flag.
  // Lazy metadata writes must derive from pendingMetadataPatch instead.
  hasBufferedChanges?: boolean;
  filename: string;
  metadata?: AudioMetadata;
  /** Portion of the audio kept on export; absent when the whole track is kept. */
  clip?: TrackClip;
  /** In-memory provenance used to prevent republishing content received through a share link. */
  sourceManifestSlug?: string;
  /** The single creator-owned publication associated with this in-memory track. */
  sharePublication?: SharePublication;
}

export interface AlbumGroup {
  id: string;
  metadataLinks?: Pick<MetadataLinks, "artist" | "year">;
  title: string;
  artist: string;
  genre: string;
  cover?: AudioMetadata["picture"];
  coverPending?: boolean;
  trackIds: string[];
  year?: number;
  /** Original provider playlist/set URL, when available. */
  sourceUrl?: string;
  /** In-memory provenance used to prevent accidental duplicate share-link imports. */
  sourceManifestSlug?: string;
  /** The single creator-owned publication associated with this in-memory album. */
  sharePublication?: SharePublication;
}

export interface MetadataLinks {
  singleAlbum: boolean;
  artist: boolean;
  year: boolean;
  genre: boolean;
  artwork: boolean;
  albumArtist: boolean;
}

export interface AppSettings {
  syncTrackNumbers: boolean;
  syncFilenames: boolean;
  audioBitrate: AudioDownloadBitrate;
  audioFormat: AudioDownloadFormat;
  applySoundCloudAlbumCoverToTracks: boolean;
  downloadAfterImport: boolean;
  autoCleanUpTitles: boolean;
  advancedMetadata: boolean;
  djAnalysis: boolean;
  keyNotation: KeyNotation;
  metadataLinks: MetadataLinks;
}

export interface ImportedAlbumMetadata {
  title: string;
  artist: string;
  genre: string;
  year?: number;
  coverUrl?: string;
}
