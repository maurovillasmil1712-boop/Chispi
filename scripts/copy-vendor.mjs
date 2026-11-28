// MapLibre v6 loads its Web Worker from a URL next to its own module file, which bundlers
// can't follow. We copy the standalone worker into /static and point MapLibre at it.
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('static/vendor', { recursive: true });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'static/vendor/maplibre-gl-worker.mjs');
console.log('copied maplibre-gl-worker.mjs to static/vendor');
