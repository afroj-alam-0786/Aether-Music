import { existsSync, readdirSync, readFileSync, statSync, createReadStream } from 'node:fs';
import { extname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const MUSIC_DIR = resolve(__dirname, 'src/assets/music');
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i;
const MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm',
};

function sanitizeAssetName(filename) {
  return filename.replace(/[#?%]/g, '_');
}

function getMusicEntries() {
  if (!existsSync(MUSIC_DIR)) return [];
  return readdirSync(MUSIC_DIR)
    .filter((name) => AUDIO_EXT_RE.test(name))
    .sort((a, b) => a.localeCompare(b))
    .map((filename) => ({
      filename,
      safeName: sanitizeAssetName(filename),
      fullPath: resolve(MUSIC_DIR, filename),
    }));
}

function storedMusicPlugin() {
  const virtualId = 'virtual:stored-music';
  const resolvedVirtualId = `\0${virtualId}`;
  let isBuild = false;

  return {
    name: 'stored-music-plugin',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
      return null;
    },
    load(id) {
      if (id !== resolvedVirtualId) return null;
      const entries = getMusicEntries();
      const tracks = entries.map((entry) => {
        if (isBuild) {
          this.emitFile({
            type: 'asset',
            fileName: `assets/music/${entry.safeName}`,
            source: readFileSync(entry.fullPath),
          });
          return {
            filename: entry.filename,
            url: `./assets/music/${encodeURIComponent(entry.safeName)}`,
          };
        }
        return {
          filename: entry.filename,
          url: `/__stored_music/${encodeURIComponent(entry.safeName)}`,
        };
      });
      return `export default ${JSON.stringify(tracks)};`;
    },
    configureServer(server) {
      server.middlewares.use('/__stored_music', (req, res, next) => {
        const reqName = decodeURIComponent((req.url || '/').replace(/^\/+/, '').split('?')[0]);
        const match = getMusicEntries().find((e) => e.safeName === reqName);
        if (!match) return next();

        const stat = statSync(match.fullPath);
        const contentType = MIME_TYPES[extname(match.filename).toLowerCase()] || 'application/octet-stream';
        const range = req.headers.range;

        if (range) {
          const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
          const start = parseInt(startStr, 10) || 0;
          const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': contentType,
          });
          createReadStream(match.fullPath, { start, end }).pipe(res);
          return;
        }

        res.writeHead(200, {
          'Content-Length': stat.size,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
        });
        createReadStream(match.fullPath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), storedMusicPlugin()],
  // Relative base ensures assets load correctly on any GitHub Pages repo or subpath
  base: './',
});
