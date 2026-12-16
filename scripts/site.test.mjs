import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { gameAssets } from './sync-game.mjs';

const root = new URL('../docs/', import.meta.url);
const site = 'https://hoangvu2k7.github.io/admingame1/';
const files = new Set(['index.html', 'admin.js', 'admin.css', '.nojekyll', ...gameAssets]);

test('Pages contains only public admin files and the approved game assets', () => {
  const paths = readdirSync(root, { recursive: true }).map(name => name.replaceAll('\\', '/'));
  assert.deepEqual(new Set(paths), new Set(['icons', ...files]));
});

test('the admin can offer Formula Rossa and target its parts in the same code', async () => {
  const { giftGroups, validRewards, describeReward } = await import('../docs/gifts.js');
  const car = giftGroups.find(group => group.kind === 'vehicle').items.find(item => item.id === 'scuderia');
  assert.equal(car.name, 'Formula Rossa');
  assert.deepEqual([car.stock.topKmh, car.price, car.gemPrice], [400, 10_000_000, 20_000]);
  const reward = { kind: 'vehicle', id: car.id };
  assert.equal(describeReward(reward), 'Xe Formula Rossa');
  assert.ok(validRewards([reward, { kind: 'part', id: 'tires:road', vehicle: car.id }]));
});

test('the admin can gift Expedition with its off-road appearance and upgrades', async () => {
  const { giftGroups, validRewards, describeReward } = await import('../docs/gifts.js');
  const car = giftGroups.find(group => group.kind === 'vehicle').items.find(item => item.id === 'expedition');
  assert.equal(car.name, 'Expedition 1000');
  assert.deepEqual([car.performance.standing500m, car.performance.topKmh, car.performance.nitroTopKmh, car.price, car.gemPrice], [3, 1000, 1200, 10_000_000, 20_000]);
  const reward = { kind: 'vehicle', id: car.id };
  assert.equal(describeReward(reward), 'Xe Expedition 1000');
  assert.ok(validRewards([reward, { kind: 'upgrade', id: 'engine', vehicle: car.id, level: 8 },
    { kind: 'color', id: 'red', vehicle: car.id }, { kind: 'rims', id: 'sport', vehicle: car.id }]));
});

test('every import, icon and stylesheet loads under the project path', () => {
  const reached = new Set(['index.html']);
  for (const name of reached) {
    const source = readFileSync(new URL(name, root), 'utf8');
    const references = /(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\b(?:src|href)=)["']([^"']+)["']|\burl\(\s*["']?([^)'"\s]+)/g;
    for (const match of source.matchAll(references)) {
      const ref = match[1] || match[2];
      if (ref.startsWith('#') || ref === 'https://game1-sc1g.onrender.com/') continue;
      const url = new URL(ref, site + name);
      assert.ok(url.href.startsWith(site), name + ' points outside Pages: ' + ref);
      const path = url.pathname.slice(new URL(site).pathname.length);
      assert.ok(files.has(path), name + ' references a missing file: ' + ref);
      reached.add(path);
    }
  }
  assert.deepEqual(new Set([...reached, '.nojekyll']), files);
});
