import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'native game');
const castleConfig = JSON.parse(fs.readFileSync(path.join(root, 'src/features/castle/castleConfig.json'), 'utf8'));
const ammoConfig = JSON.parse(fs.readFileSync(path.join(root, 'src/game/ammoConfig.json'), 'utf8'));
const unitsConfig = JSON.parse(fs.readFileSync(path.join(root, 'src/features/units/unitsConfig.json'), 'utf8'));

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const COLLAPSE_PCT = args.collapsePct !== undefined ? Number(args.collapsePct) : 1.0; // 1.0 = instant death (old), 0.5 = 50% maxHp drop dmg
const USE_CREW_MULTS = args.useCrewMults === 'true';
const CUSTOM_CREW_MULTS = args.crewMults ? JSON.parse(args.crewMults) : null;

const CELL_W = 58;
const CELL_H = 44;
const ROOM_XS = [-56, 0, 56];

function makeCastle(owner, tier, floors = 3) {
  const blocks = [];
  const hp = castleConfig.tierStats[tier].hp;
  for (let r = 0; r < floors; r++) {
    for (let c = 0; c < 3; c++) {
      blocks.push({
        owner,
        col: c,
        row: r,
        x: (c - 1) * CELL_W,
        y: -r * CELL_H,
        hp,
        maxHp: hp,
        alive: true,
      });
    }
  }
  return blocks;
}

function makeCrew(owner, level) {
  const slots = [
    { ammo: 'iron_ball', col: 0, row: 0 },
    { ammo: 'goblin_bomber', col: 2, row: 0 },
    { ammo: 'archer', col: 0, row: 1 },
    { ammo: 'wizard', col: 2, row: 1 },
  ];
  return slots.map((s) => {
    const u = unitsConfig.units[s.ammo];
    const hp = u.baseHp + (level - 1) * u.hpPerLevel;
    const damage = u.baseDamage + (level - 1) * u.dmgPerLevel;
    return {
      owner,
      ammo: s.ammo,
      col: s.col,
      row: s.row,
      x: ROOM_XS[s.col],
      y: -s.row * CELL_H,
      hp,
      maxHp: hp,
      damage,
      alive: true,
    };
  });
}

function applyExplosion(blocks, crew, hitX, hitY, targetOwner, ammoId, unitDamage) {
  const cfg = ammoConfig[ammoId];
  const blastPx = Math.max(85, cfg.blastRadius * 52);
  const crewMult = CUSTOM_CREW_MULTS
    ? (CUSTOM_CREW_MULTS[ammoId] ?? 0.72)
    : USE_CREW_MULTS
    ? (cfg.crewDamageMult ?? 0.72)
    : 0.72;

  for (const b of blocks) {
    if (!b.alive || b.owner !== targetOwner) continue;
    const dist = Math.hypot(b.x - hitX, b.y - hitY);
    if (dist <= blastPx) {
      const dmg = Math.round(unitDamage * (1 - 0.4 * (dist / blastPx)));
      b.hp -= dmg;
      if (b.hp <= 0) {
        b.hp = 0;
        b.alive = false;
        const aboveList = blocks
          .filter((ab) => ab.alive && ab.owner === targetOwner && ab.col === b.col && ab.row > b.row)
          .sort((x, y) => x.row - y.row);
        if (COLLAPSE_PCT >= 1.0) {
          for (const above of aboveList) {
            above.hp = 0;
            above.alive = false;
          }
        } else {
          for (const above of aboveList) {
            const oldRow = above.row;
            above.row = oldRow - 1;
            above.y = -above.row * CELL_H;
            above.hp -= Math.round(above.maxHp * COLLAPSE_PCT);
            // Crew on this falling block also drop & take collapse damage
            for (const cu of crew) {
              if (cu.alive && cu.owner === targetOwner && cu.col === above.col && cu.row === oldRow) {
                cu.row = above.row;
                cu.y = above.y;
                cu.hp -= Math.round(above.maxHp * COLLAPSE_PCT);
                if (cu.hp <= 0) {
                  cu.hp = 0;
                  cu.alive = false;
                }
              }
            }
            if (above.hp <= 0) {
              above.hp = 0;
              above.alive = false;
            }
          }
        }
      }
    }
  }

  for (const u of crew) {
    if (!u.alive || u.owner !== targetOwner) continue;
    const coverWall = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
    if (coverWall && coverWall.alive && targetOwner === 'enemy') continue;
    const dist = Math.hypot(u.x - hitX, u.y - hitY);
    if (dist <= blastPx * 0.95) {
      const crewDmg = Math.round(unitDamage * crewMult);
      u.hp -= crewDmg;
      if (u.hp <= 0) {
        u.hp = 0;
        u.alive = false;
      }
    }
  }
}

function fireShot(blocks, crew, attackerOwner, ammoId, accuracy, bucket) {
  const targetOwner = attackerOwner === 'player' ? 'enemy' : 'player';
  const targets = blocks.filter((b) => b.alive && b.owner === targetOwner);
  if (targets.length === 0) return;

  let t = targets[Math.floor(Math.random() * targets.length)];
  if (attackerOwner === 'enemy' && (bucket === 'stronger' || bucket === 'boss')) {
    const bottomRow = targets.filter((b) => b.row === 0);
    if (bottomRow.length > 0) {
      bottomRow.sort((a, b) => a.hp - b.hp);
      t = bottomRow[0];
    } else {
      const colHp = [0, 0, 0];
      for (const b of targets) colHp[b.col] += b.hp;
      let bestCol = targets[0].col;
      for (const b of targets) if (colHp[b.col] < colHp[bestCol]) bestCol = b.col;
      const colTargets = targets.filter((b) => b.col === bestCol).sort((a, b) => a.row - b.row);
      if (colTargets.length > 0) t = colTargets[0];
    }
  } else if (attackerOwner === 'player') {
    // Player aims at lowest alive block in a column with alive crew
    const exposed = targets.sort((a, b) => a.row - b.row);
    t = exposed[0];
  }

  const shooter = crew.find((c) => c.alive && c.owner === attackerOwner && c.ammo === ammoId)
    || crew.find((c) => c.owner === attackerOwner && c.ammo === ammoId);
  const unitDamage = shooter ? shooter.damage : ammoConfig[ammoId].damage;
  const count = ammoId === 'archer' ? 3 : 1;

  for (let i = 0; i < count; i++) {
    if (Math.random() > accuracy) continue;
    const spreadX = count === 3 ? (i - 1) * 28 : 0;
    applyExplosion(blocks, crew, t.x + spreadX, t.y, targetOwner, ammoId, unitDamage);
  }
}

// 1. Shots-to-win by ammo, tier, level, accuracy (against equal-tier 3F castle + crew)
const tiers = ['wood', 'stone', 'reinforced'];
const ammos = ['iron_ball', 'goblin_bomber', 'archer', 'wizard'];
const levels = [1, 3, 5];
const accs = [0.5, 0.6, 0.7];
const TRIALS = 400;

console.log(`=== SHOTS TO WIN (Real Win Cond: All Crew Dead OR All Blocks Dead) | collapsePct=${COLLAPSE_PCT} ===`);
for (const lvl of levels) {
  for (const acc of accs) {
    console.log(`\n-- Crew Lv.${lvl} | Player Acc ${Math.round(acc * 100)}% --`);
    for (const tier of tiers) {
      const cols = [];
      for (const ammo of ammos) {
        let sumShots = 0;
        for (let tr = 0; tr < TRIALS; tr++) {
          const blocks = makeCastle('enemy', tier, 3);
          const crew = [...makeCrew('player', lvl), ...makeCrew('enemy', lvl)];
          let shots = 0;
          while (shots < 30) {
            shots++;
            fireShot(blocks, crew, 'player', ammo, acc, 'equal');
            const eCrewAlive = crew.filter((c) => c.owner === 'enemy' && c.alive).length;
            const eBlocksAlive = blocks.filter((b) => b.alive).length;
            if (eCrewAlive === 0 || eBlocksAlive === 0) break;
          }
          sumShots += shots;
        }
        cols.push(`${ammo}:${(sumShots / TRIALS).toFixed(1)}`);
      }
      console.log(`3F_${tier.padEnd(10)} ${cols.join(' | ')}`);
    }
  }
}

// 2. Full 1v1 Match Length & Timeout Rate per Tier & Bucket (12 turns max = 6 rounds/side, 15s/turn)
const buckets = { weaker: 0.45, equal: 0.65, stronger: 0.80, boss: 0.90 };
console.log(`\n=== FULL 1v1 MATCH LENGTH & TIMEOUTS (Player Acc 60%, Lv.3, maxRounds=12) ===`);
for (const tier of tiers) {
  const parts = [];
  for (const [bName, aiAcc] of Object.entries(buckets)) {
    let sumTurns = 0, timeouts = 0, pWins = 0;
    for (let tr = 0; tr < TRIALS; tr++) {
      const blocks = [...makeCastle('player', tier, 3), ...makeCastle('enemy', tier, 3)];
      const crew = [...makeCrew('player', 3), ...makeCrew('enemy', 3)];
      const pAmmoCounts = { iron_ball: 99, goblin_bomber: 4, archer: 4, wizard: 3 };
      const eAmmoCounts = { iron_ball: 99, goblin_bomber: 4, archer: 4, wizard: 3 };
      let turns = 0;
      let winner = null;
      while (turns < 12 && !winner) {
        turns++;
        const isPlayer = turns % 2 === 1;
        const owner = isPlayer ? 'player' : 'enemy';
        const counts = isPlayer ? pAmmoCounts : eAmmoCounts;
        const aliveAmmos = [...new Set(crew.filter((u) => u.owner === owner && u.alive && counts[u.ammo] > 0).map((u) => u.ammo))];
        const specials = aliveAmmos.filter((a) => a !== 'iron_ball');
        let chosen = 'iron_ball';
        if (specials.length > 0 && Math.random() < 0.65) chosen = specials[Math.floor(Math.random() * specials.length)];
        else if (aliveAmmos.length > 0) chosen = aliveAmmos[Math.floor(Math.random() * aliveAmmos.length)];
        if (chosen !== 'iron_ball' && counts[chosen] > 0) counts[chosen]--;

        fireShot(blocks, crew, owner, chosen, isPlayer ? 0.60 : aiAcc, bName);

        const eDead = crew.filter((c) => c.owner === 'enemy' && c.alive).length === 0 || blocks.filter((b) => b.owner === 'enemy' && b.alive).length === 0;
        const pDead = crew.filter((c) => c.owner === 'player' && c.alive).length === 0 || blocks.filter((b) => b.owner === 'player' && b.alive).length === 0;
        if (eDead && !pDead) winner = 'player';
        else if (pDead) winner = 'enemy';
      }
      if (!winner) timeouts++;
      if (winner === 'player') pWins++;
      sumTurns += turns;
    }
    const avgMin = ((sumTurns / TRIALS) * 15 / 60).toFixed(2);
    parts.push(`${bName}:${avgMin}m(${Math.round((timeouts / TRIALS) * 100)}%TO,${Math.round((pWins / TRIALS) * 100)}%W)`);
  }
  console.log(`3F_${tier.padEnd(10)} ${parts.join(' | ')}`);
}
