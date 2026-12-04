# Aether — Music Player

Modern React + Vite studio music player featuring stored audio files in `src/assets/music/`, persistent browser uploads via IndexedDB (`MP3`, `WAV`, `FLAC`, `OGG`, `M4A`), real-time canvas audio visualizers (Bars, Wave, Orb), a 3-band Web Audio equalizer, playback speed control, shuffle/repeat, favorites, and keyboard shortcuts.

## Adding Music Files to the Project

Drop any `.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, or `.webm` files into:

```text
src/assets/music/
```

The app automatically discovers and bundles every audio file in `src/assets/music/` at build time — no code changes needed. Name files `Artist - Song Title.mp3` to auto-populate artist and title metadata.

Any tracks uploaded in the browser via **Add Music** or drag-and-drop are also saved locally in IndexedDB across refreshes.

## Local Development

```bash
npm install
npm run dev
```

## Deploy to Another Repository (GitHub Pages)

### Option 1: Direct CLI deploy from this workspace

Push the production `dist/` build directly to any target repository and branch:

```bash
npm run deploy -- --repo https://github.com/<username>/<target-repo>.git --branch gh-pages
```

> Tip: If your target repo serves GitHub Pages from `main` instead of `gh-pages`, pass `--branch main`.

### Option 2: Automated GitHub Actions deploy

1. In your source repository on GitHub, add a repository secret `DEPLOY_TOKEN` (a GitHub PAT with `repo` access to the target repo).
2. Add a repository variable `TARGET_REPO` set to `<username>/<target-repo>`.
3. Push to `main` and `.github/workflows/deploy-to-other-repo.yml` will build and push `dist/` to the target repo's `gh-pages` branch.
