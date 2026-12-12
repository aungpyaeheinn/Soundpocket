import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  Disc3,
  Download,
  ExternalLink,
  FileAudio,
  HardDriveDownload,
  Headphones,
  Info,
  ListMusic,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { OnlineMusic } from "@/components/online-music";
import { useLibrary } from "@/hooks/use-library";
import {
  downloadAudiusTrack,
  toOfflineAudiusTrack,
} from "@/lib/audius";
import {
  downloadJamendoTrack,
  searchJamendoTracks,
  toOfflineTrack,
} from "@/lib/jamendo";
import type {
  AudiusTrack,
  JamendoTrack,
  OnlineTrack,
  PlayableTrack,
  RepeatMode,
  Track,
} from "@/types/music";
import { formatBytes, formatTime } from "@/lib/utils";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function App() {
  const {
    tracks,
    isLoading,
    isImporting,
    error,
    setError,
    importFiles,
    saveOfflineTrack,
    removeTrack,
  } = useLibrary();
  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const youtubeFrameRef = useRef<HTMLIFrameElement>(null);
  const youtubePauseRef = useRef<(() => void) | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [streamingTrack, setStreamingTrack] = useState<OnlineTrack | null>(
    null,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(78);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [search, setSearch] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogTracks, setCatalogTracks] = useState<JamendoTrack[]>([]);
  const [audiusTracks, setAudiusTracks] = useState<AudiusTrack[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isSearchingCatalog, setIsSearchingCatalog] = useState(false);
  const [downloadingTrackId, setDownloadingTrackId] = useState<string | null>(
    null,
  );
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [installAvailable, setInstallAvailable] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [storageText, setStorageText] = useState("Checking device storage…");

  const currentTrack =
    tracks.find((track) => track.id === currentTrackId) ??
    (streamingTrack?.id === currentTrackId ? streamingTrack : null);
  const hasJamendoClientId = Boolean(
    import.meta.env.VITE_JAMENDO_CLIENT_ID?.trim(),
  );
  const filteredTracks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return tracks;
    return tracks.filter((track) =>
      `${track.title} ${track.artist} ${track.album} ${track.fileName}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [search, tracks]);

  const refreshStorageLabel = useCallback(async () => {
    try {
      const estimate = await navigator.storage?.estimate();
      if (estimate?.usage !== undefined) {
        setStorageText(`${formatBytes(estimate.usage)} used on this device`);
      } else {
        setStorageText("Saved on this device");
      }
    } catch {
      setStorageText("Saved on this device");
    }
  }, []);

  useEffect(() => {
    void refreshStorageLabel();
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      installPromptRef.current = event as BeforeInstallPromptEvent;
      setInstallAvailable(true);
    };
    const handleInstalled = () => {
      installPromptRef.current = null;
      setInstallAvailable(false);
      setIsStandalone(true);
      setShowInstallHelp(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, [refreshStorageLabel]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100;
  }, [volume]);

  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current)
        URL.revokeObjectURL(activeObjectUrlRef.current);
    };
  }, []);

  const playTrack = useCallback((track: PlayableTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    youtubePauseRef.current?.();
    if (activeObjectUrlRef.current)
      URL.revokeObjectURL(activeObjectUrlRef.current);
    const isLocalTrack = "blob" in track;
    const sourceUrl = isLocalTrack
      ? URL.createObjectURL(track.blob)
      : track.streamUrl;
    activeObjectUrlRef.current = isLocalTrack ? sourceUrl : null;

    setCurrentTrackId(track.id);
    setStreamingTrack(isLocalTrack ? null : track);
    setCurrentTime(0);
    setDuration(track.duration);
    audio.pause();
    audio.src = sourceUrl;
    audio.load();
    void audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setNotice("Tap play to start this track.");
      });
  }, []);

  const nextTrack = useCallback(() => {
    const queue =
      streamingTrack?.provider === "audius"
        ? audiusTracks
        : streamingTrack?.provider === "jamendo"
          ? catalogTracks
          : tracks;
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex(
      (track) => track.id === currentTrackId,
    );
    let nextIndex = currentIndex + 1;

    if (isShuffle && queue.length > 1) {
      const choices = queue.filter((track) => track.id !== currentTrackId);
      const randomTrack = choices[Math.floor(Math.random() * choices.length)];
      if (randomTrack) {
        playTrack(randomTrack);
        return;
      }
    }

    if (nextIndex >= queue.length) {
      if (repeatMode === "all") nextIndex = 0;
      else {
        audioRef.current?.pause();
        setIsPlaying(false);
        return;
      }
    }
    const next = queue[nextIndex];
    if (next) playTrack(next);
  }, [
    catalogTracks,
    currentTrackId,
    audiusTracks,
    isShuffle,
    playTrack,
    repeatMode,
    streamingTrack,
    tracks,
  ]);

  const previousTrack = useCallback(() => {
    const audio = audioRef.current;
    const queue =
      streamingTrack?.provider === "audius"
        ? audiusTracks
        : streamingTrack?.provider === "jamendo"
          ? catalogTracks
          : tracks;
    if (!audio || queue.length === 0) return;
    if (audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    const currentIndex = queue.findIndex(
      (track) => track.id === currentTrackId,
    );
    if (currentIndex < 0) {
      const first = queue[0];
      if (first) playTrack(first);
      return;
    }
    let previousIndex = currentIndex - 1;
    if (previousIndex < 0) {
      if (repeatMode === "all") previousIndex = queue.length - 1;
      else {
        audio.currentTime = 0;
        setCurrentTime(0);
        return;
      }
    }
    const previous = queue[previousIndex];
    if (previous) playTrack(previous);
  }, [
    catalogTracks,
    currentTrackId,
    audiusTracks,
    playTrack,
    repeatMode,
    streamingTrack,
    tracks,
  ]);

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentTrack) {
      const firstTrack = tracks[0];
      if (firstTrack) playTrack(firstTrack);
      return;
    }

    if (audio.paused) {
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() =>
          setNotice("Your browser could not start playback. Tap play again."),
        );
    } else {
      audio.pause();
    }
  }, [currentTrack, playTrack, tracks]);

  const handleEnded = useCallback(() => {
    if (repeatMode === "one") {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play();
      }
      return;
    }
    nextTrack();
  }, [nextTrack, repeatMode]);

  useEffect(() => {
    if (
      !currentTrack ||
      !("mediaSession" in navigator) ||
      !navigator.mediaSession
    )
      return;

    const session = navigator.mediaSession;
    if ("MediaMetadata" in window) {
      session.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
      });
    }

    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      [
        "play",
        () => {
          void audioRef.current?.play();
        },
      ],
      ["pause", () => audioRef.current?.pause()],
      ["previoustrack", previousTrack],
      ["nexttrack", nextTrack],
      [
        "seekbackward",
        (details) => {
          if (audioRef.current)
            audioRef.current.currentTime = Math.max(
              0,
              audioRef.current.currentTime - (details.seekOffset ?? 10),
            );
        },
      ],
      [
        "seekforward",
        (details) => {
          if (audioRef.current)
            audioRef.current.currentTime = Math.min(
              duration,
              audioRef.current.currentTime + (details.seekOffset ?? 10),
            );
        },
      ],
      [
        "seekto",
        (details) => {
          if (audioRef.current && details.seekTime !== undefined)
            audioRef.current.currentTime = details.seekTime;
        },
      ],
    ];

    handlers.forEach(([action, handler]) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* This action is not supported by the current browser. */
      }
    });

    return () => {
      handlers.forEach(([action]) => {
        try {
          session.setActionHandler(action, null);
        } catch {
          /* Ignore unsupported actions. */
        }
      });
    };
  }, [currentTrack, duration, nextTrack, previousTrack]);

  useEffect(() => {
    if ("mediaSession" in navigator && navigator.mediaSession) {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }
  }, [isPlaying]);

  const handleImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setNotice(null);
    setError(null);
    try {
      const count = await importFiles(files);
      setNotice(
        `${count} ${count === 1 ? "track" : "tracks"} saved for offline listening.`,
      );
      await refreshStorageLabel();
    } catch (cause) {
      setNotice(
        cause instanceof Error
          ? cause.message
          : "Import failed. Check your available device storage.",
      );
    }
  };

  const handleCatalogSearch = async () => {
    const query = catalogQuery.trim();
    if (!query) {
      setCatalogError("Enter a song, artist, or genre to search.");
      return;
    }

    setCatalogError(null);
    setIsSearchingCatalog(true);
    try {
      setCatalogTracks(await searchJamendoTracks(query));
    } catch (cause) {
      setCatalogTracks([]);
      setCatalogError(
        cause instanceof Error ? cause.message : "Jamendo search failed.",
      );
    } finally {
      setIsSearchingCatalog(false);
    }
  };

  const handleCatalogDownload = async (track: JamendoTrack) => {
    if (!track.downloadAllowed || !track.downloadUrl) return;

    setCatalogError(null);
    setDownloadingTrackId(track.id);
    try {
      const blob = await downloadJamendoTrack(track);
      await saveOfflineTrack(toOfflineTrack(track, blob));
      setNotice(`“${track.title}” is saved for offline listening.`);
      await refreshStorageLabel();
    } catch (cause) {
      setCatalogError(
        cause instanceof Error
          ? cause.message
          : `Could not save “${track.title}” offline.`,
      );
    } finally {
      setDownloadingTrackId(null);
    }
  };

  const handleAudiusDownload = async (track: AudiusTrack) => {
    if (!track.downloadAllowed) {
      throw new Error("The artist has not enabled downloads for this track.");
    }

    const blob = await downloadAudiusTrack(track);
    await saveOfflineTrack(toOfflineAudiusTrack(track, blob));
    setNotice(`“${track.title}” is saved for offline listening.`);
    await refreshStorageLabel();
  };

  const handleSelectYouTubeVideo = () => {
    const audio = audioRef.current;
    audio?.pause();
    if (audio) {
      audio.removeAttribute("src");
      audio.load();
    }
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    setCurrentTrackId(null);
    setStreamingTrack(null);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
  };

  const handleRemoveTrack = async (track: Track) => {
    try {
      if (track.id === currentTrackId) {
        audioRef.current?.pause();
        if (audioRef.current) {
          audioRef.current.removeAttribute("src");
          audioRef.current.load();
        }
        if (activeObjectUrlRef.current)
          URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
        setCurrentTrackId(null);
        setStreamingTrack(null);
        setCurrentTime(0);
        setDuration(0);
        setIsPlaying(false);
      }
      await removeTrack(track.id);
      await refreshStorageLabel();
      setNotice(`Removed “${track.title}” from this device.`);
    } catch {
      setNotice("Could not remove that track. Please try again.");
    }
  };

  const handleInstall = async () => {
    const promptEvent = installPromptRef.current;
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setInstallAvailable(false);
        installPromptRef.current = null;
      }
      return;
    }
    setShowInstallHelp(true);
  };

  const toggleRepeat = () => {
    setRepeatMode((mode) =>
      mode === "off" ? "all" : mode === "all" ? "one" : "off",
    );
  };

  const handleSeek = (values: number[]) => {
    const nextTime = values[0] ?? 0;
    if (audioRef.current) audioRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const progress =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="app-glow min-h-screen overflow-x-hidden text-foreground">
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) =>
          setCurrentTime(event.currentTarget.currentTime)
        }
        onLoadedMetadata={(event) =>
          setDuration(
            Number.isFinite(event.currentTarget.duration)
              ? event.currentTarget.duration
              : 0,
          )
        }
        onEnded={handleEnded}
      />

      <div className="mx-auto max-w-7xl px-4 pb-44 pt-5 sm:px-6 lg:px-8 lg:pt-8">
        <header className="flex items-center justify-between gap-2 border-b border-border/70 pb-4 sm:gap-3 sm:pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/15 sm:h-11 sm:w-11">
              <AudioLines size={21} strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-[0.1em] sm:text-base sm:tracking-[0.12em]">
                SOUNDPOCKET
              </div>
              <div className="whitespace-nowrap text-[8px] font-medium tracking-[0.08em] text-muted-foreground sm:text-[11px] sm:tracking-[0.18em]">
                YOUR MUSIC. YOUR DEVICE.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs sm:flex ${isOnline ? "border-primary/20 bg-primary/5 text-primary" : "border-amber-400/20 bg-amber-400/5 text-amber-300"}`}
            >
              {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
              {isOnline ? "Online" : "Offline"}
            </div>
            {!isStandalone && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleInstall()}
                className="gap-2"
              >
                <Smartphone size={15} />
                <span className="hidden sm:inline">
                  {installAvailable ? "Install app" : "Add to Home"}
                </span>
                <span className="sm:hidden">Install</span>
              </Button>
            )}
          </div>
        </header>

        <section className="mb-7 mt-8 flex flex-col justify-between gap-5 sm:mb-9 sm:mt-10 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_10px_hsl(var(--primary))]" />
              Offline-first music player
            </div>
            <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              Take your music <span className="text-primary">everywhere.</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              Import your own audio files once. Play them later without Wi-Fi or
              cellular data.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <HardDriveDownload size={15} className="text-primary" />
            <span>{storageText}</span>
          </div>
        </section>

        {(notice || error) && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">
            <div className="flex items-start gap-2">
              <Info size={16} className="mt-0.5 shrink-0 text-primary" />
              <span>{notice || error}</span>
            </div>
            <button
              aria-label="Dismiss message"
              onClick={() => {
                setNotice(null);
                setError(null);
              }}
              className="text-muted-foreground transition hover:text-foreground"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="flex flex-col">
          <div className="order-2 lg:order-1">
            <OnlineMusic
              savedTrackIds={new Set(tracks.map((track) => track.id))}
              onPlayAudiusTrack={playTrack}
              onSaveAudiusTrack={handleAudiusDownload}
              onAudiusTracksChange={setAudiusTracks}
              onSelectYouTubeVideo={handleSelectYouTubeVideo}
              youtubeFrameRef={youtubeFrameRef}
              youtubePauseRef={youtubePauseRef}
            />
          </div>

        <Card className="order-3 mb-5 border-border/80 bg-card/80 lg:order-2">
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Headphones size={18} className="text-primary" />
                <CardTitle className="text-lg">Discover Jamendo music</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Stream online, or save tracks offline when the artist allows it.
              </CardDescription>
            </div>
            <form
              className="flex w-full gap-2 sm:max-w-md"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCatalogSearch();
              }}
            >
              <Input
                value={catalogQuery}
                onChange={(event) => setCatalogQuery(event.target.value)}
                placeholder="Search songs, artists, or genres…"
                aria-label="Search Jamendo music"
                disabled={!hasJamendoClientId || isSearchingCatalog}
              />
              <Button
                type="submit"
                disabled={
                  !hasJamendoClientId || isSearchingCatalog || !isOnline
                }
                className="shrink-0"
              >
                {isSearchingCatalog ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Search size={16} />
                )}
                Search
              </Button>
            </form>
          </CardHeader>
          <CardContent className="pt-0">
            {!hasJamendoClientId && (
              <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-100">
                To enable catalog search, register at{" "}
                <a
                  href="https://developer.jamendo.com/v3.0"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold underline underline-offset-2"
                >
                  Jamendo for Developers
                </a>{" "}
                and set <code>VITE_JAMENDO_CLIENT_ID</code> in{" "}
                <code>.env.local</code>. The client ID is public in a browser
                app.
              </p>
            )}
            {!isOnline && (
              <p className="mb-4 text-xs text-muted-foreground">
                Connect to the internet to search and stream. Your downloaded
                library remains available offline.
              </p>
            )}
            {catalogError && (
              <p role="alert" className="mb-4 text-sm text-destructive">
                {catalogError}
              </p>
            )}
            {catalogTracks.length > 0 && (
              <div className="divide-y divide-border/70">
                {catalogTracks.map((track) => {
                  const isSaved = tracks.some(
                    (savedTrack) => savedTrack.id === track.id,
                  );
                  const isDownloading = downloadingTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className="flex flex-wrap items-center gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-primary">
                        <Music2 size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {track.title}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {track.artist} · {track.album} ·{" "}
                          {formatTime(track.duration)}
                        </div>
                        <div className="mt-1 flex gap-3 text-[11px]">
                          {track.licenseUrl && (
                            <a
                              href={track.licenseUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline-offset-2 hover:underline"
                            >
                              License
                            </a>
                          )}
                          {track.sourceUrl && (
                            <a
                              href={track.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                            >
                              Jamendo <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="ml-auto flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => playTrack(track)}
                          disabled={!isOnline}
                        >
                          <Play size={14} fill="currentColor" />
                          Play
                        </Button>
                        <Button
                          size="sm"
                          variant={isSaved ? "secondary" : "default"}
                          onClick={() => void handleCatalogDownload(track)}
                          disabled={
                            isSaved ||
                            !track.downloadAllowed ||
                            isDownloading ||
                            downloadingTrackId !== null
                          }
                          title={
                            track.downloadAllowed
                              ? undefined
                              : "The artist has not enabled downloads for this track."
                          }
                        >
                          {isDownloading ? (
                            <LoaderCircle
                              size={14}
                              className="animate-spin"
                            />
                          ) : isSaved ? (
                            <Check size={14} />
                          ) : (
                            <Download size={14} />
                          )}
                          {isDownloading
                            ? "Saving…"
                            : isSaved
                              ? "Saved"
                              : track.downloadAllowed
                                ? "Save offline"
                                : "Not downloadable"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {catalogQuery.trim() &&
              !isSearchingCatalog &&
              !catalogError &&
              catalogTracks.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No tracks found. Try another search.
                </p>
              )}
          </CardContent>
        </Card>

        <div className="order-1 flex flex-col gap-5 lg:order-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="order-2 min-w-0 lg:order-none">
            <Card className="overflow-hidden border-border/80 bg-card/80">
              <CardHeader className="gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <ListMusic size={18} className="text-primary" />
                    <CardTitle className="text-lg">Your library</CardTitle>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {tracks.length}
                    </span>
                  </div>
                  <CardDescription className="mt-1">
                    Music stored privately on this device
                  </CardDescription>
                </div>
                <div className="flex flex-col gap-2 min-[440px]:flex-row">
                  <div className="relative min-w-0 flex-1 min-[440px]:w-48">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Find a song…"
                      className="h-9 pl-9 text-xs"
                    />
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus,.aiff,.wma"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                      void handleImport(event.currentTarget.files);
                      event.currentTarget.value = "";
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isImporting}
                    className="shrink-0"
                  >
                    {isImporting ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                    ) : (
                      <Plus size={16} />
                    )}
                    {isImporting ? "Importing…" : "Add music"}
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="pt-0">
                {isLoading ? (
                  <div className="space-y-3 py-5">
                    {[1, 2, 3].map((item) => (
                      <div
                        key={item}
                        className="h-[62px] animate-pulse rounded-xl bg-muted/70"
                      />
                    ))}
                  </div>
                ) : tracks.length === 0 ? (
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-background/40 px-5 py-12 text-center">
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <FileAudio size={29} />
                    </div>
                    <h3 className="font-semibold">Your library is waiting</h3>
                    <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
                      Add MP3, M4A, WAV, FLAC and other audio files. They will
                      be saved on this device for offline playback.
                    </p>
                    <Button
                      className="mt-5"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImporting}
                    >
                      <Upload size={16} /> Import your first songs
                    </Button>
                    <p className="mt-3 text-[11px] text-muted-foreground">
                      Nothing is uploaded to a music server.
                    </p>
                  </div>
                ) : filteredTracks.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    No tracks match “{search}”.
                  </div>
                ) : (
                  <div className="divide-y divide-border/70">
                    {filteredTracks.map((track, index) => {
                      const isCurrent = track.id === currentTrackId;
                      return (
                        <div
                          key={track.id}
                          className={`group flex items-center gap-3 py-3 first:pt-1 last:pb-1 ${isCurrent ? "rounded-xl bg-primary/[0.055] px-2" : ""}`}
                        >
                          <button
                            onClick={() => playTrack(track)}
                            aria-label={`Play ${track.title}`}
                            className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border transition ${isCurrent ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-muted/70 text-muted-foreground hover:border-primary/40 hover:text-primary"}`}
                          >
                            {isCurrent && isPlaying ? (
                              <span
                                className="equalizer flex h-5 items-end gap-[3px]"
                                aria-hidden="true"
                              >
                                <span />
                                <span />
                                <span />
                              </span>
                            ) : (
                              <Music2 size={19} />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <button
                              onClick={() => playTrack(track)}
                              className="w-full min-w-0 text-left"
                            >
                              <div
                                className={`truncate text-sm font-medium ${isCurrent ? "text-primary" : "text-foreground"}`}
                              >
                                {track.title}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                {track.artist}{" "}
                                <span className="px-1 text-border">·</span>{" "}
                                {track.fileName}
                              </div>
                            </button>
                            {(track.licenseUrl || track.sourceUrl) && (
                              <div className="mt-1 flex gap-3 text-[10px]">
                                {track.licenseUrl && (
                                  <a
                                    href={track.licenseUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-primary underline-offset-2 hover:underline"
                                  >
                                    License
                                  </a>
                                )}
                                {track.sourceUrl && (
                                  <a
                                    href={track.sourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                                  >
                                    Jamendo source <ExternalLink size={10} />
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="hidden text-xs tabular-nums text-muted-foreground sm:block">
                            {formatTime(track.duration)}
                          </div>
                          <button
                            onClick={() => void handleRemoveTrack(track)}
                            aria-label={`Remove ${track.title}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground opacity-100 transition hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                          >
                            <Trash2 size={15} />
                          </button>
                          <span className="sr-only">Track {index + 1}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/50 p-4">
                <div className="rounded-xl bg-primary/10 p-2 text-primary">
                  <HardDriveDownload size={18} />
                </div>
                <div>
                  <div className="text-sm font-medium">
                    Saved on your device
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Imported audio is kept in local browser storage. No
                    streaming required.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/50 p-4">
                <div className="rounded-xl bg-violet-400/10 p-2 text-violet-300">
                  <Headphones size={18} />
                </div>
                <div>
                  <div className="text-sm font-medium">Listen your way</div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Shuffle, repeat, seek, and use supported lock-screen
                    controls.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <aside className="order-1 space-y-5 lg:order-none">
            <Card className="overflow-hidden border-border/80 bg-card/80">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Now playing</CardTitle>
                  <span className="rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-primary">
                    {streamingTrack?.id === currentTrackId
                      ? streamingTrack.provider === "audius"
                        ? "Audius stream"
                        : "Jamendo stream"
                      : "Local audio"}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="album-art relative mx-auto mb-5 flex aspect-square w-full max-w-[245px] items-center justify-center overflow-hidden rounded-[28px] border border-white/10 shadow-2xl shadow-black/25">
                  <div className="absolute inset-5 rounded-full border border-white/10" />
                  <div className="absolute inset-10 rounded-full border border-white/10" />
                  <div className="absolute inset-[4.6rem] rounded-full border border-white/10" />
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white/90 shadow-xl backdrop-blur-sm">
                    <Disc3 size={43} strokeWidth={1.15} />
                  </div>
                  <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">
                    <span>SOUNDPOCKET</span>
                    <span>LOCAL • 001</span>
                  </div>
                </div>
                <div className="text-center">
                  <div className="truncate text-base font-semibold">
                    {currentTrack?.title ?? "Nothing playing yet"}
                  </div>
                  <div className="mt-1 truncate text-sm text-muted-foreground">
                    {currentTrack?.artist ?? "Choose a song from your library"}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
                <div className="mt-2 px-0.5">
                  <Slider
                    min={0}
                    max={Math.max(duration, 1)}
                    step={0.1}
                    value={[Math.min(currentTime, duration || 0)]}
                    onValueChange={handleSeek}
                    disabled={!currentTrack || duration <= 0}
                    aria-label="Seek through track"
                  />
                </div>
                <div className="mt-5 flex items-center justify-center gap-2 min-[360px]:gap-4 sm:gap-5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Shuffle"
                    onClick={() => setIsShuffle((value) => !value)}
                    className={isShuffle ? "text-primary" : ""}
                  >
                    <Shuffle size={17} />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label="Previous track"
                    onClick={previousTrack}
                    disabled={!currentTrack}
                  >
                    <SkipBack size={19} fill="currentColor" />
                  </Button>
                  <Button
                    size="icon"
                    aria-label={isPlaying ? "Pause" : "Play"}
                    onClick={togglePlayback}
                    className="h-12 w-12 rounded-full shadow-lg shadow-primary/20"
                  >
                    {isPlaying ? (
                      <Pause size={21} fill="currentColor" />
                    ) : (
                      <Play
                        size={21}
                        fill="currentColor"
                        className="translate-x-0.5"
                      />
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label="Next track"
                    onClick={nextTrack}
                    disabled={!currentTrack}
                  >
                    <SkipForward size={19} fill="currentColor" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Repeat ${repeatMode}`}
                    onClick={toggleRepeat}
                    className={repeatMode !== "off" ? "text-primary" : ""}
                  >
                    {repeatMode === "one" ? (
                      <Repeat1 size={17} />
                    ) : (
                      <Repeat size={17} />
                    )}
                  </Button>
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <VolumeX
                    size={15}
                    className="shrink-0 text-muted-foreground"
                  />
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[volume]}
                    onValueChange={(value) => setVolume(value[0] ?? 78)}
                    aria-label="Volume"
                  />
                  <Volume2
                    size={15}
                    className="shrink-0 text-muted-foreground"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/80 bg-card/70">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Download size={17} className="text-primary" />
                  <CardTitle className="text-base">Make it offline</CardTitle>
                </div>
                <CardDescription>
                  Do this once before heading out.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    1
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Open SoundPocket while connected to the internet and install
                    it to your Home Screen.
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    2
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Tap{" "}
                    <span className="font-medium text-foreground">
                      Add music
                    </span>{" "}
                    and select audio files stored on your phone.
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    3
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Play a track once, then switch to Airplane Mode to test
                    offline playback.
                  </p>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
        </div>

        <footer className="mt-10 border-t border-border/70 py-5 text-center text-xs text-muted-foreground">
          <p>
            SoundPocket™ <span className="px-1 text-border">·</span> Created
            by Aung Pyae Hein <span className="px-1 text-border">·</span> ©{" "}
            {new Date().getFullYear()}
          </p>
          <nav aria-label="Legal" className="mt-2 flex justify-center gap-4">
            <a href="/privacy.html" className="hover:text-primary">
              Privacy Policy
            </a>
            <a href="/terms.html" className="hover:text-primary">
              Terms of Use
            </a>
          </nav>
        </footer>
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/90 px-4 pt-3 shadow-[0_-14px_40px_rgba(0,0,0,0.25)] backdrop-blur-2xl sm:px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-2 h-0.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 pb-1 sm:gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                {currentTrack ? <Disc3 size={19} /> : <Music2 size={19} />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold sm:text-sm">
                  {currentTrack?.title ?? "Your music is ready"}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {currentTrack?.artist ?? "Add audio files to get started"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous"
                onClick={previousTrack}
                disabled={!currentTrack}
              >
                <SkipBack size={15} />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label={isPlaying ? "Pause music" : "Play music"}
                onClick={togglePlayback}
                className="h-10 w-10 rounded-full"
              >
                {isPlaying ? (
                  <Pause size={17} fill="currentColor" />
                ) : (
                  <Play size={17} fill="currentColor" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next"
                onClick={nextTrack}
                disabled={!currentTrack}
              >
                <SkipForward size={15} />
              </Button>
            </div>
            <div className="flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
              <span className="hidden tabular-nums sm:inline">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
              <span
                className={`flex items-center gap-1 rounded-full px-2 py-1 ${isOnline ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}
              >
                {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span className="hidden min-[420px]:inline">
                  {isOnline ? "Ready offline" : "Offline mode"}
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowInstallHelp(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Smartphone size={20} />
                </div>
                <div>
                  <h2 id="install-title" className="font-semibold">
                    Add SoundPocket to Home Screen
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Install it once to open it like an app.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowInstallHelp(false)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={17} />
              </button>
            </div>
            <div className="space-y-3 rounded-xl bg-muted/60 p-4 text-sm leading-6">
              <p>
                <strong className="text-foreground">iPhone / iPad:</strong> Open
                this site in Safari, tap the Share button, choose{" "}
                <strong className="text-foreground">Add to Home Screen</strong>,
                then tap Add.
              </p>
              <p>
                <strong className="text-foreground">Android:</strong> Open this
                site in Chrome, tap the three-dot menu, then choose{" "}
                <strong className="text-foreground">Install app</strong> or{" "}
                <strong className="text-foreground">Add to Home screen</strong>.
              </p>
            </div>
            <Button
              className="mt-4 w-full"
              onClick={() => setShowInstallHelp(false)}
            >
              <Check size={16} /> Got it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
