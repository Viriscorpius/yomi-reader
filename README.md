# Yomi Reader

A local-first Japanese reader for PC, iPhone, Android, and iPad. Readings, dictionary edits, vocabulary, annotations, and progress live in this browser's IndexedDB. Devices do not automatically sync.

## Run on your PC

Install Node.js 22, then run:

```powershell
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Development mode does not register an offline service worker.

## Build and check the PWA

```powershell
npm run build
node --test scripts/pwa.test.mjs
npm run preview
```

Open http://127.0.0.1:4173. In Settings → Reading, wait for “Ready for offline reading on this device.” The production build caches the whole app, bundled dictionary, icons, and paper textures. It needs HTTPS on a hosted website; localhost also supports offline testing.

Run `npm run test:browser` for responsive layout, dictionary popup, offline reading/vocabulary persistence, and update lifecycle checks. These tests use isolated headless Edge on Windows. On other systems, run `npx playwright install chromium` first, or set `PWA_BROWSER_CHANNEL` to an installed supported browser channel. Screenshots go in the ignored `test-results` folder.

For the Safari-engine checks, install WebKit with `npx playwright install webkit`, set the environment variable `PWA_BROWSER_ENGINE` to `webkit`, and run `npm run test:browser` again. Browser-engine checks cover app behavior, but real iOS installation and device-specific gestures still need checking on a device.

`npm run build` also regenerates the existing standalone `Yomi Reader.html` for PC use. That file is separate from the installable website and does not provide PWA caching. `npm run build:web` builds only the website in `dist`.

## Publish using your GitHub account

1. Create or choose a GitHub repository and push this project's source, including `public`, `scripts`, and `.github/workflows/deploy.yml`. Do not upload `node_modules`, `dist`, or a browser's saved data.
2. In the repository, choose **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Push to your repository's default branch, or run **Actions → Deploy Yomi Reader to GitHub Pages → Run workflow** on that branch.
4. Wait for the workflow to finish. Its deployment output and **Settings → Pages** show your website URL.
5. Open that URL on each device and install using the instructions below.

The workflow detects the Pages base path, so project URLs such as `https://USERNAME.github.io/REPOSITORY/` work without hard-coding the repository name. Future pushes to the default branch publish updates automatically. Publishing has not happened just because the workflow exists locally.

Build and publication run in separate jobs. Publication passes the exact uploaded artifact ID to GitHub's Pages API to avoid the artifact-name lookup race in `actions/deploy-pages` ([upstream issue #451](https://github.com/actions/deploy-pages/issues/451)). It logs Pages status while waiting and cancels a stalled deployment after 15 minutes. Run `node --test scripts/deploy-pages.test.cjs` to check this handling.

GitHub Pages availability depends on your account plan and repository visibility. The published app is generally public. Personal readings entered into the app stay in the browser; sample content bundled in the source is published with the website.

References: [Vite Pages deployment](https://vite.dev/guide/static-deploy#github-pages), [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Install on each device

- **iPhone / iPad:** open the published URL in Safari → Share → Add to Home Screen → enable Open as Web App if offered → Add.
- **Android:** open in Chrome → menu → Install app or Add to Home screen. An Install Yomi Reader button also appears in Settings when the browser offers installation.
- **Windows PC:** open in Chrome or Edge and use the browser's install button/menu, or the install button in Yomi Reader's Settings when available. You can also keep using it in a normal browser tab.

On each device, launch the app while online and wait for the offline-ready message in Settings before disconnecting. Then test reopening it offline, opening a story, looking up a word, and saving vocabulary. Installation menu wording varies by browser/version. Verify touch selection and pen input on your actual devices; desktop emulation cannot certify every device/browser combination.

On touch screens, the paragraph assistance buttons are visually hidden. Swipe a Japanese paragraph right to toggle its translation, or left to toggle romaji; repeat the same swipe to hide it. Vertical movement scrolls normally, word taps open dictionary lookup, and assistance swipes are disabled in pen mode. Desktop users retain the paragraph buttons. The hidden actions remain available to screen readers and appear when focused using a keyboard.

## Updates and local data

Updates download in the background when online. If another app window is open, Settings shows **Reload to update** once the new version is fully cached. Finish edits before choosing it. Closing all app windows also lets a waiting update activate. Updating the app does not clear your library.

Each device, browser, and website address has its own saved data. Your existing localhost library does not automatically move to GitHub Pages. Keep the same hosted address; changing it creates a separate storage location. Clearing site data, private browsing, or browser storage eviction can remove local data. Automatic sync and backup/import are not included in this change.

## App icons

Icons are checked into `public/icons`. Regenerate with `node scripts/create-icons.mjs`.
