#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'assets');
const MAX_DIM = 2048;
const MAX_SCREEN_GPU_MB = 80;

function readImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.png') {
    if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') {
      throw new Error(`Invalid PNG: ${filePath}`);
    }
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }

  if (ext === '.webp') {
    if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
      throw new Error(`Invalid WebP: ${filePath}`);
    }
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { w, h };
    }
    if (chunk === 'VP8 ') {
      const w = buf.readUInt16LE(26) & 0x3fff;
      const h = buf.readUInt16LE(28) & 0x3fff;
      return { w, h };
    }
    if (chunk === 'VP8L') {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      const w = 1 + (((b1 & 0x3f) << 8) | b0);
      const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return { w, h };
    }
    throw new Error(`Unsupported WebP chunk (${chunk}): ${filePath}`);
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) break;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xc3) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
    throw new Error(`Invalid JPEG: ${filePath}`);
  }

  return null;
}

function walkImages(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkImages(full, out);
    else if (/\.(png|jpe?g|webp)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walkImages(ASSETS_DIR).sort();
const meta = new Map();
let failed = false;

console.log('=== Asset Dimension & GPU Memory Audit ===');
for (const f of files) {
  const rel = path.relative(ASSETS_DIR, f).replace(/\\/g, '/');
  const dims = readImageDimensions(f);
  const gpuMb = (dims.w * dims.h * 4) / (1024 * 1024);
  const kb = fs.statSync(f).size / 1024;
  meta.set(rel, { ...dims, gpuMb, kb });

  if (dims.w > MAX_DIM || dims.h > MAX_DIM) {
    console.error(`FAIL: ${rel} (${dims.w}x${dims.h}) exceeds ${MAX_DIM}px`);
    failed = true;
  }
}

const SCREEN_BUDGETS = {
  Splash: ['splash-screen.webp'],
  MainMenu: [
    'backgrounds/bg_jungle.webp',
    'sprites/player_castle.webp',
    'sprites/crew_iron_ball.webp',
    'sprites/crew_goblin_bomber.webp',
    'sprites/crew_archer.webp',
    'sprites/crew_wizard.webp',
  ],
  CastleBuilder: [
    'backgrounds/bg_jungle.webp',
    'sprites/hull_and_tracks.webp',
    'sprites/castle_layers/top_roof.webp',
    'sprites/castle_layers/floor_wood.webp',
    'sprites/castle_layers/floor_stone.webp',
    'sprites/castle_layers/floor_iron.webp',
  ],
  UnitsScreen: [
    'backgrounds/bg_jungle.webp',
    'sprites/hull_and_tracks.webp',
    'sprites/castle_layers/top_roof.webp',
    'sprites/crew_iron_ball.webp',
    'sprites/crew_goblin_bomber.webp',
    'sprites/crew_archer.webp',
    'sprites/crew_wizard.webp',
  ],
  Battle: [
    'backgrounds/bg_jungle.webp', // Lazy-loaded active arena only
    'atlases/game_atlas.webp',    // Single atlas for all 20 sprites
    'sprites/crew_iron_ball.webp',
    'sprites/crew_goblin_bomber.webp',
    'sprites/crew_archer.webp',
    'sprites/crew_wizard.webp',
  ],
};

console.log('\n=== Per-Screen Estimated GPU Memory ===');
for (const [screen, list] of Object.entries(SCREEN_BUDGETS)) {
  let totalMb = 0;
  for (const rel of list) {
    const info = meta.get(rel);
    if (!info) {
      console.error(`FAIL: Missing asset referenced by ${screen}: ${rel}`);
      failed = true;
      continue;
    }
    totalMb += info.gpuMb;
  }
  const status = totalMb > MAX_SCREEN_GPU_MB ? 'FAIL' : 'PASS';
  console.log(`${status}: ${screen.padEnd(15)} ${totalMb.toFixed(2)} MB / ${MAX_SCREEN_GPU_MB} MB`);
  if (totalMb > MAX_SCREEN_GPU_MB) failed = true;
}

if (failed) {
  process.exit(1);
}
console.log('\nAll asset budget checks passed.');
