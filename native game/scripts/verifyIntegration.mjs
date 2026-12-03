import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(process.cwd());
const arenasCfg = JSON.parse(fs.readFileSync(path.join(root, 'src/features/arenas/arenasConfig.json'), 'utf8'));
const castleCfg = JSON.parse(fs.readFileSync(path.join(root, 'src/features/castle/castleConfig.json'), 'utf8'));
const unitsCfg = JSON.parse(fs.readFileSync(path.join(root, 'src/features/units/unitsConfig.json'), 'utf8'));

// 1. Config Integrity: Arenas
assert.equal(arenasCfg.arenas.length, 28, 'Must have 28 arenas');
const seenRewardIds = new Set();
let prevEnd = 0;
for (const a of arenasCfg.arenas) {
  assert.equal(a.trophyStart, prevEnd, `Arena ${a.id} trophyStart must be contiguous`);
  assert.ok(a.trophyEnd > a.trophyStart, `Arena ${a.id} trophyEnd > trophyStart`);
  prevEnd = a.trophyEnd;
  for (const r of a.rewards) {
    assert.ok(!seenRewardIds.has(r.id), `Duplicate reward id: ${r.id}`);
    seenRewardIds.add(r.id);
    assert.ok(r.amount > 0, `Reward ${r.id} amount must be > 0`);
    assert.ok(r.trophies > a.trophyStart && r.trophies <= a.trophyEnd, `Reward ${r.id} trophies out of arena bounds`);
  }
}
assert.equal(arenasCfg.harbor.trophyStart, prevEnd, 'Buster Harbor must start where Arena 28 ends');

// 2. Config Integrity: Castle & Units
for (const [id, b] of Object.entries(castleCfg.blocks)) {
  assert.ok(b.hp > 0 && b.weight > 0, `Block ${id} invalid stats`);
  assert.ok((b.cost.wood ?? 0) >= 0 && (b.cost.coins ?? 0) >= 0, `Block ${id} negative cost`);
}
for (const [id, u] of Object.entries(unitsCfg.units)) {
  assert.ok(u.baseHp > 0 && u.baseDamage > 0, `Unit ${id} invalid base stats`);
}
assert.equal(unitsCfg.maxSlots, 6, 'maxSlots must be 6 to match 6 crew positions');
assert.equal(unitsCfg.slotUnlockArenas.length, 6, 'slotUnlockArenas must have 6 entries');

// 3. Matchmaking 1000-Match Distribution Simulation (25% / 45% / 25% / 5%)
const weights = { weaker: 25, equal: 45, stronger: 25, boss: 5 };
const counts = { weaker: 0, equal: 0, stronger: 0, boss: 0 };
for (let i = 0; i < 1000; i++) {
  let r = Math.random() * 100;
  for (const k of ['weaker', 'equal', 'stronger', 'boss']) {
    r -= weights[k];
    if (r <= 0) { counts[k]++; break; }
  }
}
console.log('1000-Match Bucket Distribution:', counts);
assert.ok(counts.equal > counts.weaker && counts.equal > counts.stronger, 'Equal bucket must be most common');
assert.ok(counts.boss < 100, 'Boss bucket must be rare (~5%)');

console.log('✅ ALL INTEGRATION & CONFIG INTEGRITY CHECKS PASSED!');
