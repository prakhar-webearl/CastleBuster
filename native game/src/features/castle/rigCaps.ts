// War rig castle towers (art: the castle art export, castle_levels.py). The towers stand on the
// boxes of the rig's top floor: one big belfry while that floor has a single box, then the
// reference castle's row of towers and turrets as the floor fills up (2 to 5 boxes).
// The battle engine (engineHtml.ts) uses the same table (RIG_CAP_LAYOUT is passed to it).
import { RIG_CAP_GEOM } from '../../game/rigCapSprites';

export { RIG_CAP_GEOM };

export type RigCapKind = 'belfry' | 'horn_l' | 'lamp' | 'tower' | 'exhaust' | 'horn_r';

/** Tower kind on each box of the top floor (left to right), by how many boxes that floor has. */
export const RIG_CAP_LAYOUT: Record<number, RigCapKind[]> = {
  1: ['belfry'],
  2: ['lamp', 'exhaust'],
  3: ['lamp', 'tower', 'exhaust'],
  4: ['horn_l', 'lamp', 'exhaust', 'horn_r'],
  5: ['horn_l', 'lamp', 'tower', 'exhaust', 'horn_r'],
};

/** Height of each tower's art above its block (hull px), measured from the exported art. */
export const RIG_CAP_ART_H: Record<RigCapKind, number> = { belfry: 278, horn_l: 175, lamp: 361, tower: 185, exhaust: 341, horn_r: 175 };
/** Towers with an upper window (a second hero seat). */
export const RIG_BIG_TOWERS: RigCapKind[] = ['lamp', 'exhaust'];

/**
 * A big tower is built in 2 steps. Its base alone shows the art's bottom floor (RIG_GEOM.boxH)
 * with the tower's roof (the art's top RIG_CAP_ROOF_H, cone + open belfry) set straight on it;
 * the top step adds the floors between, lifting the roof up. Hull px from the art's top.
 */
export const RIG_CAP_ROOF_H: Partial<Record<RigCapKind, number>> = { lamp: 160, exhaust: 179 };
