"use client";

import { useState } from "react";
import { GithubIcon, TwitterIcon, UnfoldMoreIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { AppSettings } from "@/features/library/types";
import SettingsLinkMap from "@/features/settings/SettingsLinkMap";
import {
  AUDIO_BITRATE_OPTIONS,
  AUDIO_FORMAT_OPTIONS,
  KEY_NOTATION_OPTIONS,
} from "@/features/settings/settings";

interface SettingsSectionProps {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
}

const checkboxRowClassName = "flex cursor-pointer select-none items-start gap-3 py-1";

const audioFormatLabels = {
  best: "best compatible",
  mp3: "mp3",
} as const satisfies Record<AppSettings["audioFormat"], string>;

const audioFormatDescriptions = {
  best: "keeps the original audio without converting it, usually opus from youtube and m4a from soundcloud.",
  mp3: "converts every download to mp3 at the selected bitrate.",
} as const satisfies Record<AppSettings["audioFormat"], string>;

const keyNotationLabels = {
  standard: "standard",
  camelot: "camelot",
  both: "standard and camelot",
} as const satisfies Record<AppSettings["keyNotation"], string>;

const keyNotationDescriptions = {
  standard: "tags note names, with m for minor keys.",
  camelot: "tags camelot wheel numbers, with a for minor and b for major.",
  both: "tags the musical name and shows its camelot code beside it.",
} as const satisfies Record<AppSettings["keyNotation"], string>;

export function ImportingSettingsSection({ settings, onChange }: SettingsSectionProps) {
  const [formatOpen, setFormatOpen] = useState(false);
  const [bitrateOpen, setBitrateOpen] = useState(false);

  return (
    <section className="flex max-w-xl flex-col gap-5">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">importing</h3>
        <p className="text-sm leading-5 text-muted-foreground">
          choose what happens the moment audio lands in your library.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">download format</span>
        <Popover open={formatOpen} onOpenChange={setFormatOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-between px-2 font-normal"
              aria-label={`download format, ${audioFormatLabels[settings.audioFormat]}`}
            >
              <span>{audioFormatLabels[settings.audioFormat]}</span>
              <HugeiconsIcon
                icon={UnfoldMoreIcon}
                strokeWidth={2}
                className="size-4 text-muted-foreground"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) p-1"
            role="group"
            aria-label="download format"
          >
            {AUDIO_FORMAT_OPTIONS.map((format) => (
              <Button
                key={format}
                type="button"
                variant="ghost"
                className={`h-auto min-h-10 w-full justify-start px-2 py-1.5 text-start font-normal ${settings.audioFormat === format ? "bg-accent text-accent-foreground" : ""}`}
                aria-pressed={settings.audioFormat === format}
                onClick={() => {
                  onChange({ ...settings, audioFormat: format });
                  setFormatOpen(false);
                }}
              >
                <span className="min-w-0 space-y-0.5">
                  <span className="block text-sm">{audioFormatLabels[format]}</span>
                  <span className="block text-xs leading-4 text-muted-foreground">
                    {audioFormatDescriptions[format]}
                  </span>
                </span>
              </Button>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">mp3 bitrate</span>
        <Popover open={bitrateOpen} onOpenChange={setBitrateOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-between px-2 font-normal"
              aria-label={`mp3 bitrate, ${settings.audioBitrate} kbps`}
            >
              <span>
                {settings.audioBitrate} <span className="text-muted-foreground">kbps</span>
              </span>
              <HugeiconsIcon
                icon={UnfoldMoreIcon}
                strokeWidth={2}
                className="size-4 text-muted-foreground"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) p-1"
            role="group"
            aria-label="mp3 bitrate"
          >
            {AUDIO_BITRATE_OPTIONS.map((bitrate) => (
              <Button
                key={bitrate}
                type="button"
                variant="ghost"
                className={`h-8 w-full justify-start px-2 font-normal ${settings.audioBitrate === bitrate ? "bg-accent text-accent-foreground" : ""}`}
                aria-pressed={settings.audioBitrate === bitrate}
                onClick={() => {
                  onChange({ ...settings, audioBitrate: bitrate });
                  setBitrateOpen(false);
                }}
              >
                {bitrate} <span className="text-muted-foreground">kbps</span>
              </Button>
            ))}
          </PopoverContent>
        </Popover>
        <p className="text-xs leading-5 text-muted-foreground">
          {settings.audioFormat === "best"
            ? "used when a download falls back to mp3."
            : "higher bitrates preserve more detail but result in larger files."}
        </p>
      </div>
      <label className={checkboxRowClassName}>
        <Checkbox
          checked={settings.applySoundCloudAlbumCoverToTracks}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              applySoundCloudAlbumCoverToTracks: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">
            use the soundcloud album cover for every track
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">
            applied once at import. individual track covers stay editable afterwards.
          </span>
        </span>
      </label>
      <label className={checkboxRowClassName}>
        <Checkbox
          checked={settings.downloadAfterImport}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              downloadAfterImport: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">
            start download immediately after import
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">
            useful if you don't need detailed tagging and want a faster download
          </span>
        </span>
      </label>
    </section>
  );
}

export function EditingSettingsSection({ settings, onChange }: SettingsSectionProps) {
  return (
    <section className="flex max-w-xl flex-col gap-5">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">editing</h3>
        <p className="text-sm leading-5 text-muted-foreground">
          choose which fields the track editor shows you and fills in for you.
        </p>
      </div>
      <label className={checkboxRowClassName}>
        <Checkbox
          id="advanced-metadata"
          checked={settings.advancedMetadata}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              advancedMetadata: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">show advanced fields</span>
          <span className="block text-xs leading-5 text-muted-foreground">
            adds album artist, disc number, composer, bpm, key, comments, and lyrics to the track
            editor.
          </span>
        </span>
      </label>
      <label className={checkboxRowClassName}>
        <Checkbox
          checked={settings.autoCleanUpTitles}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              autoCleanUpTitles: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">
            clean up track titles automatically
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">
            removes repeated artist names, album names, and labels like "(official audio)" from
            newly imported tracks. you can undo it from the notification.
          </span>
        </span>
      </label>
      <DjAnalysisSettings settings={settings} onChange={onChange} />
      <label className={checkboxRowClassName}>
        <Checkbox
          id="find-lyrics"
          checked={settings.findLyrics}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              findLyrics: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">find lyrics</span>
          <span className="block text-xs leading-5 text-muted-foreground">
            looks up each track's title and artist on lrclib and fills its empty lyrics field,
            synced when available. apple music shows them without syncing, and spotify doesn't read
            lyrics from files.
          </span>
        </span>
      </label>
    </section>
  );
}

/** The tempo and key detection controls shown in the editing section. */
function DjAnalysisSettings({ settings, onChange }: SettingsSectionProps) {
  const [notationOpen, setNotationOpen] = useState(false);

  return (
    <>
      <label className={checkboxRowClassName}>
        <Checkbox
          id="dj-analysis"
          checked={settings.djAnalysis}
          onCheckedChange={(checked) =>
            onChange({
              ...settings,
              djAnalysis: checked === true,
            })
          }
          className="mt-0.5"
        />
        <span className="space-y-0.5">
          <span className="block text-sm font-medium leading-5">detect bpm and key</span>
          <span className="block text-xs leading-5 text-muted-foreground">
            for dj software. analyzes each track on this device and fills its empty bpm and key
            fields. tracks longer than 15 minutes are skipped.
          </span>
        </span>
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">key notation</span>
        <Popover open={notationOpen} onOpenChange={setNotationOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full justify-between px-2 font-normal"
              aria-label={`key notation, ${keyNotationLabels[settings.keyNotation]}`}
              disabled={!settings.djAnalysis}
            >
              <span>{keyNotationLabels[settings.keyNotation]}</span>
              <HugeiconsIcon
                icon={UnfoldMoreIcon}
                strokeWidth={2}
                className="size-4 text-muted-foreground"
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) p-1"
            role="group"
            aria-label="key notation"
          >
            {KEY_NOTATION_OPTIONS.map((notation) => (
              <Button
                key={notation}
                type="button"
                variant="ghost"
                className={`h-auto min-h-10 w-full justify-start px-2 py-1.5 text-start font-normal ${settings.keyNotation === notation ? "bg-accent text-accent-foreground" : ""}`}
                aria-pressed={settings.keyNotation === notation}
                onClick={() => {
                  onChange({ ...settings, keyNotation: notation });
                  setNotationOpen(false);
                }}
              >
                <span className="min-w-0 space-y-0.5">
                  <span className="block text-sm">{keyNotationLabels[notation]}</span>
                  <span className="block text-xs leading-4 text-muted-foreground">
                    {keyNotationDescriptions[notation]}
                  </span>
                </span>
              </Button>
            ))}
          </PopoverContent>
        </Popover>
        <p className="text-xs leading-5 text-muted-foreground">
          applies to keys detected from now on. keys already on a track are left as they are.
        </p>
      </div>
    </>
  );
}

export function LinkingSettingsSection({ settings, onChange }: SettingsSectionProps) {
  return (
    <section className="flex max-w-2xl flex-col gap-6">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">linking</h3>
        <p className="max-w-[65ch] text-sm leading-5 text-muted-foreground">
          linked fields are synced with their source. unlink a field to allow it to be freely
          edited.
        </p>
      </div>
      <SettingsLinkMap settings={settings} onChange={onChange} />
    </section>
  );
}

export function AboutSettingsSection() {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">about</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            tagium exists to make device-local music more accessible to everyone.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">ethics</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            tagium is not a piracy tool and cannot be used as one. it only works with free, publicly
            accessible audio. it cannot be used to bypass paywalls or access private content.
          </p>
          <p className="text-sm leading-6 text-muted-foreground">
            you are responsible for the content you download and how you use it. credit original
            creators, support artists, and don't violate any terms or licenses.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">acknowledgements</h3>
          <div className="flex flex-col gap-2 text-sm leading-6 text-muted-foreground">
            <p>
              <a
                href="https://cobalt.tools/"
                target="_blank"
                rel="noreferrer"
                className="cursor-pointer text-brand underline-offset-4 hover:underline"
              >
                cobalt
              </a>{" "}
              and{" "}
              <a
                href="https://imput.net/"
                target="_blank"
                rel="noreferrer"
                className="cursor-pointer text-brand underline-offset-4 hover:underline"
              >
                imput
              </a>
              , for their incredible downloading api service. they're a huge inspiration for this
              tool!
            </p>
            <p>
              <a
                href="https://lrclib.net/"
                target="_blank"
                rel="noreferrer"
                className="cursor-pointer text-brand underline-offset-4 hover:underline"
              >
                lrclib
              </a>
              , for the free, community-built lyrics database behind find lyrics.
            </p>
          </div>
        </div>
      </section>

      <nav className="flex items-center gap-3" aria-label="social links">
        <a
          href="https://github.com/flamboh/tagium"
          target="_blank"
          rel="noreferrer"
          aria-label="github"
          className="inline-flex size-12 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
        >
          <HugeiconsIcon icon={GithubIcon} strokeWidth={2} className="size-6" aria-hidden="true" />
        </a>
        <a
          href="https://x.com/flambohh"
          target="_blank"
          rel="noreferrer"
          aria-label="twitter"
          className="inline-flex size-12 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
        >
          <HugeiconsIcon icon={TwitterIcon} strokeWidth={2} className="size-6" aria-hidden="true" />
        </a>
      </nav>
    </div>
  );
}
