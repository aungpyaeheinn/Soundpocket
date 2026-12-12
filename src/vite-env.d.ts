/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_JAMENDO_CLIENT_ID?: string
  readonly VITE_AUDIUS_API_KEY?: string
  readonly VITE_YOUTUBE_API_KEY?: string
}
