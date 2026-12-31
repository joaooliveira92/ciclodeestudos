import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

/**
 * Added to the built page only: the dev server needs inline scripts and a socket.
 * The hash lets the one inline script (the theme, applied before first paint) run.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
        );
        const policy = [
          "default-src 'self'",
          `script-src 'self' 'wasm-unsafe-eval' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; ');
        return [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
        ];
      },
    },
  };
}

/**
 * Writes `sw.js`: `src/sw.js` preceded by the files of this build, so that the app opens without a connection.
 * Read from disk once everything is written, the database worker and `public/` included.
 */
function serviceWorker(): Plugin {
  let out = '';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(out.length).replaceAll('\\', '/'))
        // The app is in Portuguese: other alphabets are fetched if a name ever needs them.
        .filter((path) => !/^\/(_headers|sw\.js)$|-(cyrillic)[-\w]*\.woff2$/.test(path))
        .sort();
      const code = readFileSync(fileURLToPath(new URL('./src/sw.js', import.meta.url)), 'utf8');
      // The page is asked for as `/`: some hosts redirect `/index.html`, which a navigation refuses.
      const urls = files.map((path) => (path === '/index.html' ? '/' : path));
      const hash = createHash('sha256').update(code);
      files.forEach((path) => hash.update(path).update(readFileSync(join(out, path))));
      const header = `const CACHE = 'ciclo-pre-${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(urls)};\n`;
      writeFileSync(join(out, 'sw.js'), header + code);
    },
  };
}

export default defineConfig({
  plugins: [preact(), tailwindcss(), contentSecurityPolicy(), serviceWorker()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        // Bits shared by the on-demand parts would otherwise be a request each, all under 2 kB.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'common', test: /domain[\\/]catalog|components[\\/]Field|lucide-preact[\\/].*[\\/](x|chevron-right)\./ },
          ],
        },
      },
    },
  },
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  worker: { format: 'es' },
});
