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
2. Create `.env.local` in the project root and add:

   ```text
   VITE_JAMENDO_CLIENT_ID=your_client_id
   ```

3. Restart the dev server or rebuild/redeploy the app.

The client ID is public in a browser app; do not put private credentials in `VITE_` variables. Offline saving is offered only when Jamendo's API says the artist allows downloads. Track licenses and attribution still apply; review them on Jamendo before reuse. Tracks saved this way are stored in the same on-device library as imported files.

## Important notes

- Import the audio files on the phone itself. Files imported on your computer are not automatically copied to your phone.
- Jamendo online search and streaming require an internet connection. Only tracks that Jamendo marks as downloadable can be saved for offline listening.
- Follow Jamendo's API terms and each track's license, including any attribution or non-commercial requirements.
- Browser storage can be cleared by the user or the operating system, and storage limits vary by device/browser. Keep your original music files backed up elsewhere.
- Background playback and lock-screen controls depend on browser and operating-system support. The app uses the Media Session API where available, but a web app cannot guarantee identical behavior to a native music app on every phone.
- Some audio formats may not be supported by a particular browser/device even if the file picker allows selecting them.

## UI components

The project includes small shadcn-style Button, Card, Input and Slider components. Styling is powered by Tailwind CSS v4.
# Soundpocket
# Soundpocket
