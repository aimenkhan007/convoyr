// MapLibre's web worker does not survive bundling, so serve the library's own worker file.
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/maplibre', { recursive: true })
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/maplibre/maplibre-gl-worker.mjs')
