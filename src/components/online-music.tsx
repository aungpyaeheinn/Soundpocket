import { useState } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import {
  Check,
  Download,
  ExternalLink,
  LoaderCircle,
  Music2,
  Play,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { searchAudiusTracks } from '@/lib/audius'
import { searchYouTubeVideos, type YouTubeVideo } from '@/lib/youtube'
import type { AudiusTrack } from '@/types/music'
import { formatTime } from '@/lib/utils'

interface OnlineMusicProps {
  savedTrackIds: Set<string>
  onPlayAudiusTrack: (track: AudiusTrack) => void
  onSaveAudiusTrack: (track: AudiusTrack) => Promise<void>
  onAudiusTracksChange: (tracks: AudiusTrack[]) => void
  onSelectYouTubeVideo: () => void
  youtubeFrameRef: RefObject<HTMLIFrameElement | null>
  youtubePauseRef: MutableRefObject<(() => void) | null>
}

function YouTubeCatalog({
  onSelectVideo,
  youtubeFrameRef,
  pauseRef,
}: {
  onSelectVideo: () => void
  youtubeFrameRef: RefObject<HTMLIFrameElement | null>
  pauseRef: MutableRefObject<(() => void) | null>
}) {
  const [query, setQuery] = useState('')
  const [videos, setVideos] = useState<YouTubeVideo[]>([])
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [hasAcceptedPolicies, setHasAcceptedPolicies] = useState(false)

  const submitSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const searchTerm = query.trim()
    if (!searchTerm) {
      setError('Enter an artist or video to search.')
      return
    }

    setError(null)
    setIsSearching(true)
    try {
      setVideos(await searchYouTubeVideos(searchTerm))
    } catch (cause) {
      setVideos([])
      setError(cause instanceof Error ? cause.message : 'YouTube search failed.')
    } finally {
      setIsSearching(false)
    }
  }

  const selectVideo = (video: YouTubeVideo) => {
    onSelectVideo()
    setSelectedVideo(video)
    pauseRef.current = () => {
      youtubeFrameRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
        'https://www.youtube.com',
      )
    }
  }

  const updatePolicyConsent = (accepted: boolean) => {
    setHasAcceptedPolicies(accepted)
    if (!accepted) {
      pauseRef.current?.()
      pauseRef.current = null
      setSelectedVideo(null)
      setVideos([])
      onSelectVideo()
    }
  }

  return (
    <Card className="border-border/80 bg-card/80">
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg">YouTube videos</CardTitle>
          <CardDescription className="mt-1">
            Watch and listen online in YouTube’s official player.
          </CardDescription>
        </div>
        <form className="flex w-full gap-2 sm:max-w-md" onSubmit={(event) => void submitSearch(event)}>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search YouTube…"
            aria-label="Search YouTube videos"
            disabled={!import.meta.env.VITE_YOUTUBE_API_KEY?.trim() || !hasAcceptedPolicies || isSearching}
          />
          <Button
            type="submit"
            disabled={!import.meta.env.VITE_YOUTUBE_API_KEY?.trim() || !hasAcceptedPolicies || isSearching || !navigator.onLine}
            className="shrink-0"
          >
            {isSearching ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </Button>
        </form>
      </CardHeader>
      <CardContent className="pt-0">
        {!import.meta.env.VITE_YOUTUBE_API_KEY?.trim() && (
          <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-100">
            Add a Google YouTube Data API v3 key as <code>VITE_YOUTUBE_API_KEY</code> in{' '}
            <code>.env.local</code>. Restrict the key to YouTube Data API v3 and your site’s
            HTTP referrers.
          </p>
        )}
        <label className="mb-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
          <input
            type="checkbox"
            checked={hasAcceptedPolicies}
            onChange={(event) => updatePolicyConsent(event.currentTarget.checked)}
            className="mt-1 accent-primary"
          />
          <span>
            I agree to the{" "}
            <a href="/terms.html" target="_blank" rel="noreferrer" className="text-primary underline">
              SoundPocket Terms
            </a>{" "}
            and{" "}
            <a href="/privacy.html" target="_blank" rel="noreferrer" className="text-primary underline">
              Privacy Policy
            </a>
            . YouTube features are subject to{" "}
            <a
              href="https://www.youtube.com/t/terms"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              YouTube’s Terms of Service
            </a>
            .
          </span>
        </label>
        {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
        {selectedVideo && (
          <div className="mb-5">
            <div className="mb-2 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{selectedVideo.title}</p>
                <p className="text-xs text-muted-foreground">{selectedVideo.channelTitle}</p>
              </div>
              <a
                href={`https://www.youtube.com/watch?v=${selectedVideo.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs text-primary hover:underline"
              >
                YouTube <ExternalLink size={12} />
              </a>
            </div>
            <iframe
              ref={youtubeFrameRef}
              key={selectedVideo.id}
              className="aspect-video min-h-[200px] w-full rounded-xl bg-black"
              src={`https://www.youtube.com/embed/${selectedVideo.id}?enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&playsinline=1`}
              title={`YouTube video player: ${selectedVideo.title}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        )}
        {videos.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {videos.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => selectVideo(video)}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background/50 p-2 text-left transition hover:border-primary/40"
              >
                {video.thumbnailUrl ? (
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    className="h-14 w-24 shrink-0 rounded-lg bg-muted object-contain"
                  />
                ) : (
                  <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Play size={18} />
                  </div>
                )}
                <span className="min-w-0">
                  <span className="block line-clamp-2 text-xs font-medium">{video.title}</span>
                  <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                    {video.channelTitle}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
        {query.trim() && !isSearching && !error && videos.length === 0 && (
          <p className="py-3 text-center text-sm text-muted-foreground">No videos found.</p>
        )}
      </CardContent>
    </Card>
  )
}

function AudiusCatalog({
  savedTrackIds,
  onPlayTrack,
  onSaveTrack,
  onAudiusTracksChange,
}: Pick<OnlineMusicProps, 'savedTrackIds' | 'onAudiusTracksChange'> & {
  onPlayTrack: OnlineMusicProps['onPlayAudiusTrack']
  onSaveTrack: OnlineMusicProps['onSaveAudiusTrack']
}) {
  const [query, setQuery] = useState('')
  const [tracks, setTracks] = useState<AudiusTrack[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const submitSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const searchTerm = query.trim()
    if (!searchTerm) {
      setError('Enter a song, artist, or genre to search.')
      return
    }

    setError(null)
    setIsSearching(true)
    try {
      const results = await searchAudiusTracks(searchTerm)
      setTracks(results)
      onAudiusTracksChange(results)
    } catch (cause) {
      setTracks([])
      onAudiusTracksChange([])
      setError(cause instanceof Error ? cause.message : 'Audius search failed.')
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <Card className="border-border/80 bg-card/80">
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg">Audius music</CardTitle>
          <CardDescription className="mt-1">
            Stream online, or save creator-enabled downloads for offline listening.
          </CardDescription>
        </div>
        <form className="flex w-full gap-2 sm:max-w-md" onSubmit={(event) => void submitSearch(event)}>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search songs, artists, or genres…"
            aria-label="Search Audius music"
            disabled={isSearching}
          />
          <Button type="submit" disabled={isSearching || !navigator.onLine} className="shrink-0">
            {isSearching ? <LoaderCircle size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </Button>
        </form>
      </CardHeader>
      <CardContent className="pt-0">
        {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
        {tracks.length > 0 && (
          <div className="divide-y divide-border/70">
            {tracks.map((track) => {
              const isSaved = savedTrackIds.has(track.id)
              const isDownloading = downloadingId === track.id
              return (
                <div key={track.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/70 text-primary">
                    <Music2 size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{track.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {track.artist} · {formatTime(track.duration)}
                    </p>
                    {track.sourceUrl && (
                      <a
                        href={track.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                      >
                        Audius source <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  <div className="ml-auto flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => onPlayTrack(track)} disabled={!navigator.onLine}>
                      <Play size={14} fill="currentColor" /> Play
                    </Button>
                    <Button
                      size="sm"
                      variant={isSaved ? 'secondary' : 'default'}
                      disabled={isSaved || !track.downloadAllowed || downloadingId !== null}
                      title={track.downloadAllowed ? undefined : 'This track is not marked downloadable by its creator.'}
                      onClick={() => {
                        setError(null)
                        setDownloadingId(track.id)
                        void onSaveTrack(track)
                          .catch((cause: unknown) => {
                            setError(cause instanceof Error ? cause.message : 'Could not save this track offline.')
                          })
                          .finally(() => setDownloadingId(null))
                      }}
                    >
                      {isDownloading ? <LoaderCircle size={14} className="animate-spin" /> : isSaved ? <Check size={14} /> : <Download size={14} />}
                      {isSaved ? 'Saved' : track.downloadAllowed ? 'Save offline' : 'Not downloadable'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {query.trim() && !isSearching && !error && tracks.length === 0 && (
          <p className="py-3 text-center text-sm text-muted-foreground">No tracks found.</p>
        )}
      </CardContent>
    </Card>
  )
}

export function OnlineMusic({
  savedTrackIds,
  onPlayAudiusTrack,
  onSaveAudiusTrack,
  onAudiusTracksChange,
  onSelectYouTubeVideo,
  youtubeFrameRef,
  youtubePauseRef,
}: OnlineMusicProps) {
  return (
    <section className="mb-5 space-y-5">
      <YouTubeCatalog
        onSelectVideo={onSelectYouTubeVideo}
        youtubeFrameRef={youtubeFrameRef}
        pauseRef={youtubePauseRef}
      />
      <AudiusCatalog
        savedTrackIds={savedTrackIds}
        onPlayTrack={onPlayAudiusTrack}
        onSaveTrack={onSaveAudiusTrack}
        onAudiusTracksChange={onAudiusTracksChange}
      />
    </section>
  )
}
