// War rig roof caps (art: scripts/build_rig_caps.py). A deck column gets a steel cap on its
// top box once it is at least 3 floors tall and its 3rd-floor box is steel or better; the cap
// then moves up with every floor built on that column. Floors 1-2 never show a cap.
// The battle engine (engineHtml.ts) applies the same rule to the boxes still standing.
import type { ImageSourcePropType } from 'react-native';
import { RIG_CAP_GEOM } from '../../game/rigCapSprites';

export { RIG_CAP_GEOM };

export type RigCapKind = 'spike' | 'horn_l' | 'horn_r' | 'lamp' | 'exhaust' | 'tower';

export const RIG_CAP_SPRITES: Record<RigCapKind, ImageSourcePropType> = {
  spike: require('../../../assets/cars/rig_cap_spike.png'),
  horn_l: require('../../../assets/cars/rig_cap_horn_l.png'),
  horn_r: require('../../../assets/cars/rig_cap_horn_r.png'),
  lamp: require('../../../assets/cars/rig_cap_lamp.png'),
  exhaust: require('../../../assets/cars/rig_cap_exhaust.png'),
  tower: require('../../../assets/cars/rig_cap_tower.png'),
};

/** Floor (0-based row) whose box must be steel or better to unlock a column's cap. */
export const RIG_CAP_UNLOCK_ROW = 2;
const LAST_COL = 4;

/**
 * Which kind of cap each capped column wears. `heights[c]` is the column's floor count,
 * `capped[c]` whether it has earned a cap. The lookout tower goes on the tallest capped
 * column nearest the middle; outer columns get horns; the tower's neighbours a spotlight
 * (left) and an exhaust stack (right); the rest a spike.
 */
export function assignRigCapKinds(heights: number[], capped: boolean[]): Record<number, RigCapKind> {
  const cols = heights.map((_, c) => c).filter((c) => capped[c]);
  const out: Record<number, RigCapKind> = {};
  if (cols.length === 0) return out;
  const tallest = Math.max(...cols.map((c) => heights[c]));
  const tower = cols
    .filter((c) => heights[c] === tallest)
    .sort((a, b) => Math.abs(a - 2) - Math.abs(b - 2) || a - b)[0];
  for (const c of cols) {
    out[c] =
      c === tower ? 'tower'
      : c === 0 ? 'horn_l'
      : c === LAST_COL ? 'horn_r'
      : c === tower - 1 ? 'lamp'
      : c === tower + 1 ? 'exhaust'
      : 'spike';
  }
  return out;
}
