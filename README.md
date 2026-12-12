# SoundPocket — Offline Music PWA

A small React + TypeScript music player designed to be installed on a phone and used without cellular data.

## How offline playback works

- The PWA service worker precaches the built app shell (HTML, JS, CSS and icons).
- When you import songs, the original audio files are stored in IndexedDB on that device.
- Playback uses local Blob URLs from IndexedDB. It does not stream songs from a server.
- The music library is private to the browser profile and installation on that device. It does not sync between your laptop and phone.

## Requirements

- Node.js 20.19+ (recommended for the current Vite PWA tooling)
- npm

## Run locally

```bash
npm install
npm run dev
```

## Build and preview

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.

## Deploy to Vercel

1. Push this project to a GitHub repository.
2. Import the repository in Vercel.
3. Use the Vite framework preset, or set:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy. `vercel.json` includes the SPA fallback and the service worker is generated at build time.
5. Open the deployed HTTPS URL on your phone and install it to the Home Screen.

## Install on a phone

- **iPhone/iPad:** Open the deployed site in Safari → Share → Add to Home Screen → Add.
- **Android:** Open the site in Chrome → menu → Install app / Add to Home screen.

Open the installed app once while online so its app shell can be cached. Then use **Add music** to select audio files stored on the phone. After import, turn on Airplane Mode and test playback before going out.

## Discover and save Jamendo tracks

SoundPocket can search Jamendo's catalog and stream tracks while online. To enable it:

1. Register an app at [Jamendo for Developers](https://developer.jamendo.com/v3.0) and obtain a client ID.
2. Create `.env.local` in the project root and add the credentials for the services you want to enable:

   ```text
   VITE_JAMENDO_CLIENT_ID=your_client_id
   VITE_AUDIUS_API_KEY=your_audius_api_key
   VITE_YOUTUBE_API_KEY=your_google_youtube_data_api_v3_key
   ```

   The Jamendo client ID is needed for Jamendo search. Audius search works without a key but an API key is recommended for higher limits. YouTube search requires a Google API key with YouTube Data API v3 enabled. Users must agree to SoundPocket's terms and privacy policy before using YouTube search.

3. Restart the dev server after changing `.env.local`; add the same variables to your hosting provider before rebuilding/redeploying.

These `VITE_` values are public in a browser app. Restrict the Google key to YouTube Data API v3 and your site’s HTTP referrers; never put private credentials in frontend variables. YouTube videos play in YouTube’s visible embedded player and cannot be saved for offline listening. Audius offline saving is offered only when the API marks the creator’s track as downloadable. Jamendo downloads are available only when the artist allows them. Track licenses and attribution still apply; review them on the source service. Downloaded/imported audio is stored in this device’s library.

## Important notes

- Import the audio files on the phone itself. Files imported on your computer are not automatically copied to your phone.
- Jamendo online search and streaming require an internet connection. Only tracks that Jamendo marks as downloadable can be saved for offline listening.
- Audius search and streaming require an internet connection; only tracks marked downloadable by their creator can be saved offline. A free Audius API key is recommended for better API limits.
- YouTube search requires a Google API key and internet access. Playback stays in the visible YouTube embed; YouTube content is not downloaded or added to the offline library.
- Follow Jamendo's API terms and each track's license, including any attribution or non-commercial requirements.
- Follow Audius's API terms and each creator's download settings and track rights.
- Browser storage can be cleared by the user or the operating system, and storage limits vary by device/browser. Keep your original music files backed up elsewhere.
- Background playback and lock-screen controls depend on browser and operating-system support. The app uses the Media Session API where available, but a web app cannot guarantee identical behavior to a native music app on every phone.
- Some audio formats may not be supported by a particular browser/device even if the file picker allows selecting them.

## UI components

The project includes small shadcn-style Button, Card, Input and Slider components. Styling is powered by Tailwind CSS v4.
# Soundpocket
# Soundpocket
