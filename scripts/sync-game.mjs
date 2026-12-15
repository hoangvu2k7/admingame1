import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Only browser assets belong in Pages. Never copy the game directory itself.
export const gameAssets = [
  'catalog.js', 'events.js', 'track-cars.js', 'gifts.js', 'app-platform.js',
  'lobby-art.js', 'driver-art.js', 'jeep-art.js', 'wheel-art.js', 'vehicle-art.js',
  'physics.js', 'renderer.js', 'scenes.js',
  'icons/icon.svg', 'icons/garage.svg', 'icons/menu.svg',
];

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const source = process.argv[2] || fileURLToPath(new URL('../../xedua/', import.meta.url));
  const target = fileURLToPath(new URL('../docs/', import.meta.url));
  mkdirSync(join(target, 'icons'), { recursive: true });
  for (const name of gameAssets) copyFileSync(join(source, name), join(target, name));
  console.log('Đã đồng bộ', gameAssets.length, 'tệp giao diện từ game.');
}
