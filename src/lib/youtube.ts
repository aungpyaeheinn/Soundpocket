export interface YouTubeVideo {
  id: string
  title: string
  channelTitle: string
  thumbnailUrl: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function searchYouTubeVideos(
  query: string,
): Promise<YouTubeVideo[]> {
  const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY?.trim()
  if (!apiKey) {
    throw new Error(
      'Add VITE_YOUTUBE_API_KEY to .env.local to search YouTube videos.',
    )
  }

  const url = new URL('https://youtube.googleapis.com/youtube/v3/search')
  url.searchParams.set('key', apiKey)
  url.searchParams.set('part', 'snippet')
  url.searchParams.set('type', 'video')
  url.searchParams.set('videoEmbeddable', 'true')
  url.searchParams.set('maxResults', '8')
  url.searchParams.set('q', query)

  const response = await fetch(url)
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error(
        'YouTube search was denied. Check your API key, enabled Data API v3, and quota.',
      )
    }
    throw new Error(`YouTube search failed (HTTP ${response.status}).`)
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new Error('YouTube returned an unexpected response.')
  }

  return payload.items.flatMap((item): YouTubeVideo[] => {
    if (!isRecord(item) || !isRecord(item.id) || !isRecord(item.snippet)) {
      return []
    }
    const id = item.id.videoId
    const title = item.snippet.title
    const channelTitle = item.snippet.channelTitle
    const thumbnails = item.snippet.thumbnails
    if (
      typeof id !== 'string' ||
      !/^[\w-]{11}$/.test(id) ||
      typeof title !== 'string' ||
      typeof channelTitle !== 'string' ||
      !isRecord(thumbnails)
    ) {
      return []
    }

    const preferredThumbnail =
      thumbnails.medium ?? thumbnails.high ?? thumbnails.default
    const thumbnailUrl =
      isRecord(preferredThumbnail) &&
      typeof preferredThumbnail.url === 'string' &&
      preferredThumbnail.url.startsWith('https://')
        ? preferredThumbnail.url
        : ''
    return [{ id, title, channelTitle, thumbnailUrl }]
  })
}
