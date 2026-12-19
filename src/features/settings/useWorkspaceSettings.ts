import { useCallback, useLayoutEffect, useRef } from "react";
import { analytics } from "@/analytics";
import { saveAppSettings } from "@/features/settings/settings";
import { getMetadataLinkState } from "@/features/library/metadataLinks";
import type { SettingsPageProps } from "@/features/settings/SettingsPage";
import { reportSystemFailure } from "@/shared/systemFailure";
import type { AppSettings } from "@/features/library/types";
import type { WorkspaceNavigation } from "@/features/workspace/workspaceNavigation";

export const useWorkspaceSettings = ({
  settings,
  setSettings,
  navigation,
}: {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  navigation: Pick<WorkspaceNavigation, "goBack">;
}): SettingsPageProps => {
  const settingsRef = useRef(settings);
  useLayoutEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const onChange = useCallback(
    (nextSettings: AppSettings) => {
      const previous = settingsRef.current;

      const changed =
        previous.syncTrackNumbers !== nextSettings.syncTrackNumbers ||
        previous.syncFilenames !== nextSettings.syncFilenames ||
        previous.audioBitrate !== nextSettings.audioBitrate ||
        previous.audioFormat !== nextSettings.audioFormat ||
        previous.applySoundCloudAlbumCoverToTracks !==
          nextSettings.applySoundCloudAlbumCoverToTracks ||
        previous.downloadAfterImport !== nextSettings.downloadAfterImport ||
        previous.autoCleanUpTitles !== nextSettings.autoCleanUpTitles ||
        previous.advancedMetadata !== nextSettings.advancedMetadata ||
        previous.djAnalysis !== nextSettings.djAnalysis ||
        previous.keyNotation !== nextSettings.keyNotation ||
        previous.findLyrics !== nextSettings.findLyrics ||
        Object.values(previous.metadataLinks).some(
          (enabled, index) => enabled !== Object.values(nextSettings.metadataLinks)[index],
        );

      const saved = saveAppSettings(nextSettings);
      setSettings(nextSettings);
      settingsRef.current = nextSettings;

      if (!saved && changed) {
        reportSystemFailure(new Error("settings storage unavailable"), "storage");
      }

      if (saved && changed) {
        analytics.capture({
          type: "settings_changed",
          syncFilenames: nextSettings.syncFilenames,
          audioBitrate: nextSettings.audioBitrate,
          audioFormat: nextSettings.audioFormat,
          applySoundCloudCover: nextSettings.applySoundCloudAlbumCoverToTracks,
          downloadAfterImport: nextSettings.downloadAfterImport,
          autoCleanUpTitles: nextSettings.autoCleanUpTitles,
          advancedMetadata: nextSettings.advancedMetadata,
          djAnalysis: nextSettings.djAnalysis,
          keyNotation: nextSettings.keyNotation,
          findLyrics: nextSettings.findLyrics,
          metadataLinks: getMetadataLinkState(nextSettings),
        });
      }
    },
    [setSettings],
  );

  return { settings, onChange, onBack: navigation.goBack };
};
