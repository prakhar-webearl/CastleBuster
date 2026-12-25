import React from 'react';
import RimImage from './RimImage';
import { Image, ImageSourcePropType, StyleProp, Text, View, ViewStyle } from 'react-native';
import PartImage from './PartImage';
import { TouchableOpacity } from './SoundTouchable';
import { RIG_GEOM, RIG_PART_SPRITES } from '../features/castle/warRigParts';
import { RigBuildView } from '../features/castle/inProgress';
import { getRigLayout, isRigTowerTopCell, RigBoxes, WAR_RIG_PLAYER_FLIP } from '../features/castle/warRigsConfig';
import { RIG_BIG_TOWERS, RIG_CAP_ART_H, RIG_CAP_GEOM } from '../features/castle/rigCaps';

const BRICK_TILE = require('../../assets/cars/rig_brick_tile.png');
/** Crew screen: a black copy laid over each castle piece darkens it but keeps its design. */
const DARK = { tintColor: '#07070a', opacity: 0.72 };
import BuildingFx, { getBuildRise } from './BuildingFx';

interface Props {
  boxes: RigBoxes;
  /** Rendered width of the tank; height follows from how many rows of boxes it has. */
  width: number;
  /** Builder mode: tap a box to inspect / upgrade it. */
  onPressBox?: (index: number) => void;
  selectedIndex?: number | null;
  /** Builder mode: empty deck cells where a box can be added, shown as tappable "+" slots. */
  ghostCells?: number[];
  onPressGhost?: (cell: number) => void;
  /** "+" slots the base is still too weak for: drawn locked (a tap still calls onPressGhost). */
  lockedGhosts?: number[];
  style?: StyleProp<ViewStyle>;
  /** Crew portraits seated inside boxes, keyed by box index. */
  occupants?: Record<number, ImageSourcePropType | undefined>;
  /** Boxes under construction (cell index -> progress 0..1 and seconds left): shows the builder at work. */
  building?: Record<number, RigBuildView>;
  /** Crew seating screen: the boxes open up into one dark brick room (same look as your
   *  turn in battle) and every hero stands on a ledge, even empty seats get a ledge. */
  showSeats?: boolean;
  /** Draw a dark window in every seat (block, tower, wing), even with no hero in it. */
  emptySeats?: boolean;
  /** Crew screen: the castle art darkened (design kept); every seat gets a wooden ledge with its hero standing on it. */
  ledgeSeats?: boolean;
  /** Crew screen drag: hold a seat to pick its hero up (the screen tracks the finger). */
  onLongPressBox?: (index: number) => void;
  onPressOutBox?: () => void;
  /** Crew screen drag: each seat's view, to find the one a hero is dropped on. */
  registerSeat?: (index: number, view: React.ComponentRef<typeof View> | null) => void;
}

/** Small window in a box (bottom boxH part) with the hero seen through it; same window as in battle. */
function Seat({ k, hero }: { k: number; hero?: ImageSourcePropType }) {
  const h = RIG_GEOM.boxH * k;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: '20%',
        right: '20%',
        bottom: h * 0.2,
        height: h * 0.7,
        borderRadius: 5,
        backgroundColor: 'rgba(12,21,24,0.82)',
        borderWidth: 2,
        borderColor: '#8FA3B5',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      {hero && <Image source={hero} style={{ width: '130%', height: '118%', marginBottom: -4 }} resizeMode="contain" />}
    </View>
  );
}

/**
 * Width to draw the rig at inside a maxW x maxH box, on one shared scale: a full-length
 * (5-column) hull would be maxW wide, so a rig with few boxes looks small and grows as
 * boxes are added; tall rigs shrink to fit the height. `buildCells`: pieces being built, whose
 * countdown must fit in too.
 */
export function getWarRigFitWidth(boxes: RigBoxes, maxW: number, maxH: number, ghostCells: number[] = [], buildCells: number[] = []) {
  const layout = getRigLayout(boxes, ghostCells);
  const over = Math.max(0, ...layout.seats.filter((q) => buildCells.includes(q.cell)).map((q) => getBuildRise(q.w, q.w * 1.1) - (q.y + q.h)));
  const k = Math.min(maxW / RIG_GEOM.hullW, maxH / (layout.height + over));
  return layout.width * k;
}
/** Width that fits the whole castle (towers and wings included) inside maxW x maxH. */
export function getWarRigContainWidth(boxes: RigBoxes, maxW: number, maxH: number) {
  const layout = getRigLayout(boxes);
  const k = Math.min(maxW / layout.width, maxH / layout.height);
  return layout.width * k;
}

/** Small wooden ledge a hero stands on (top surface at `top`). */
function Ledge({ cx, top, w, selected }: { cx: number; top: number; w: number; selected?: boolean }) {
  const t = Math.max(3, w * 0.09);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: cx - w / 2, top, width: w, height: t * 2.6 }}>
      <View style={{ position: 'absolute', left: w * 0.18 - 2, top: t, width: 4, height: t * 1.5, backgroundColor: '#3c2616', borderWidth: 1, borderColor: '#8A5A32' }} />
      <View style={{ position: 'absolute', right: w * 0.18 - 2, top: t, width: 4, height: t * 1.5, backgroundColor: '#3c2616', borderWidth: 1, borderColor: '#8A5A32' }} />
      <View
        style={{
          position: 'absolute', left: 0, right: 0, top: 0, height: t, borderRadius: 2,
          backgroundColor: selected ? '#d97706' : '#7c4a26',
          borderWidth: selected ? 1.6 : 1.2, borderColor: selected ? '#fde047' : '#8A5A32',
        }}
      />
    </View>
  );
}

/** The player's war rig: the tank hull with its deck boxes, assembled from part sprites. */
export default function WarRigView({ boxes, width, onPressBox, selectedIndex, ghostCells, onPressGhost, lockedGhosts, style, occupants, showSeats, emptySeats, ledgeSeats, building, onLongPressBox, onPressOutBox, registerSeat }: Props) {
  const layout = getRigLayout(boxes, onPressGhost ? ghostCells ?? [] : []);
  const extraTop = 0;
  // a new piece is faded while it is built; an upgraded one stays solid in its old look
  const isNew = (i: number) => !!building?.[i] && !building[i].upgrade;
  const k = width / layout.width;
  const height = layout.height * k;
  const flip = WAR_RIG_PLAYER_FLIP ? { transform: [{ scaleX: -1 }] } : null;

  if (showSeats) {
    // Open room: black silhouette of the boxes, brick inner wall, heroes on ledges.
    const bodyH = RIG_GEOM.boxH * k;
    const heroH = bodyH * 0.74;
    return (
      <View style={[{ width, height }, flip, style]} pointerEvents="box-none">
        <Image
          source={RIG_PART_SPRITES[layout.hullKey]}
          style={{ position: 'absolute', left: layout.hullX * k, top: layout.hullY * k, width: layout.hullW * k, height: (layout.height - layout.hullY) * k }}
          resizeMode="stretch"
        />
        {/* 1. black silhouettes (antennas and caps included) */}
        {[...layout.parts, ...layout.parapets].map((p) => (
          <Image
            key={`sil_${p.key}_${p.index}`}
            source={RIG_PART_SPRITES[p.key]}
            pointerEvents="none"
            style={{ position: 'absolute', left: p.x * k, top: p.y * k, width: p.w * k, height: p.h * k, tintColor: '#050507' }}
            resizeMode="stretch"
          />
        ))}
        {layout.wings.map((wg) => (
          <Image
            key={`wsil_${wg.side}`}
            source={RIG_PART_SPRITES[wg.key]}
            pointerEvents="none"
            style={{ position: 'absolute', left: wg.x * k, top: wg.y * k, width: wg.w * k, height: wg.h * k, tintColor: '#050507' }}
            resizeMode="stretch"
          />
        ))}
        {layout.caps.map((cap) => (
          <Image
            key={`csil_${cap.index}`}
            source={RIG_PART_SPRITES[cap.key]}
            pointerEvents="none"
            style={{ position: 'absolute', left: cap.x * k, top: cap.y * k, width: cap.w * k, height: cap.h * k, tintColor: '#050507' }}
            resizeMode="stretch"
          />
        ))}
        {/* 2. brick inner wall in every seat (blocks, towers, wings), joined across neighbours */}
        {layout.seats.map((p) => {
          const near = (dx: number, dy: number) => layout.seats.some((q) => Math.abs(q.x - (p.x + dx)) < 4 && Math.abs(q.y - (p.y + dy)) < 4);
          const right = near(RIG_GEOM.colStep, 0) ? 12 : 0;
          const up = near(0, -RIG_GEOM.rowStep) ? 8 : 0;
          return (
            <View
              key={`brick_${p.cell}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: (p.x + 4) * k,
                top: (p.y + 4 - up) * k,
                width: (p.w - 8 + right) * k,
                height: (p.h - 6 + up) * k,
                overflow: 'hidden',
                backgroundColor: '#1b1a1f',
              }}
            >
              <Image source={BRICK_TILE} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} resizeMode="repeat" />
            </View>
          );
        })}
        {/* 3. ledges + heroes */}
        {layout.seats.map((p) => {
          const hero = occupants ? occupants[p.cell] : undefined;
          const cx = (p.x + p.w / 2) * k;
          const feet = (p.y + p.h) * k - bodyH * 0.2;
          return (
            <React.Fragment key={`seat_${p.cell}`}>
              <Ledge cx={cx} top={feet} w={p.w * k * 0.62} selected={selectedIndex === p.cell} />
              {hero && (
                <Image
                  source={hero}
                  pointerEvents="none"
                  style={{ position: 'absolute', left: cx - heroH * 0.6, top: feet - heroH + 1, width: heroH * 1.2, height: heroH }}
                  resizeMode="contain"
                />
              )}
            </React.Fragment>
          );
        })}
        {/* 4. tap targets */}
        {onPressBox &&
          layout.seats.map((p) => (
            <TouchableOpacity
              key={`tap_${p.cell}`}
              activeOpacity={0.7}
              onPress={() => onPressBox(p.cell)}
              style={{ position: 'absolute', left: p.x * k, top: p.y * k, width: p.w * k, height: p.h * k }}
            >
              {selectedIndex === p.cell && (
                <View pointerEvents="none" style={{ flex: 1, borderWidth: 3, borderColor: '#ffd23f', borderRadius: 6 }} />
              )}
            </TouchableOpacity>
          ))}
      </View>
    );
  }

  const abs = (q: { x: number; y: number; w: number; h: number }) => ({
    position: 'absolute' as const,
    left: q.x * k,
    top: (q.y + extraTop) * k,
    width: q.w * k,
    height: q.h * k,
  });
  return (
    <View style={[{ width, height }, flip, style]} pointerEvents="box-none">
      <PartImage
        source={RIG_PART_SPRITES[layout.hullKey]}
        style={{ position: 'absolute', left: layout.hullX * k, top: (layout.hullY + extraTop) * k, width: layout.hullW * k, height: (layout.height - layout.hullY) * k }}
      />
      {/* Side wings hang behind the ends of the full 3rd floor. */}
      {layout.wings.map((wg) => (
        <PartImage
          key={`wing_${wg.side}`}
          source={RIG_PART_SPRITES[wg.key]}
          style={[abs(wg), { opacity: isNew(wg.index) ? 0.4 : 1 }]}
        />
      ))}
      {ledgeSeats &&
        layout.wings.map((q) => (
          <Image key={`dark_w_${q.index}`} source={RIG_PART_SPRITES[q.key]} pointerEvents="none" style={[abs(q), DARK]} resizeMode="stretch" />
        ))}
      {/* Blocks floor by floor, each floor's battlement tops (kangoore) right after it, so the
          floor above covers a top that sits half under it. */}
      {[...layout.parts.map((p) => ({ p, top: false })), ...layout.parapets.map((p) => ({ p, top: true }))]
        .sort((a, b) => Math.floor(a.p.index / 5) - Math.floor(b.p.index / 5) || Number(a.top) - Number(b.top))
        .map(({ p, top }) => (
          <PartImage
            key={`${top ? 'par' : 'box'}_${p.index}`}
            source={RIG_PART_SPRITES[p.key]}
            style={[abs(p), { opacity: isNew(p.index) ? 0.4 : 1 }]}
          />
        ))}
      {ledgeSeats &&
        layout.parts.map((q) => (
          <Image key={`dark_p_${q.index}`} source={RIG_PART_SPRITES[q.key]} pointerEvents="none" style={[abs(q), DARK]} resizeMode="stretch" />
        ))}
      {ledgeSeats &&
        layout.parapets.map((q) => (
          <Image key={`dark_par_${q.index}`} source={RIG_PART_SPRITES[q.key]} pointerEvents="none" style={[abs(q), DARK]} resizeMode="stretch" />
        ))}
      {/* Towers on the 2nd floor. A big tower with only its base: the art's bottom floor with its
          roof set straight on it (the top step lifts the roof up). While the top is being built
          the whole tower shows faded over the solid base. */}
      {layout.caps.map((cap) => {
        const topBuilding = !cap.topBuilt && !!building?.[cap.topCell];
        const fade = isNew(cap.index);
        const boxH = RIG_GEOM.boxH;
        // one slice of the art: rows [srcY, srcY + h) drawn with its top at dstY (hull px)
        const slice = (id: string, sprite: string, srcY: number, h: number, dstY: number, extra?: object) => (
          <View key={id} style={{ position: 'absolute', left: cap.x * k, top: (dstY + extraTop) * k, width: cap.w * k, height: h * k, overflow: 'hidden' }}>
            <PartImage source={RIG_PART_SPRITES[sprite]} style={{ position: 'absolute', left: 0, top: -srcY * k, width: cap.w * k, height: cap.h * k, ...extra }} />
          </View>
        );
        const baseY = cap.y + cap.h - boxH;
        // [sprite, srcY, h, dstY, fade]: the base floor in the base's level, the rest in the top's
        const pieces: [string, number, number, number, boolean][] =
          cap.roofH > 0 && !topBuilding
            ? [[cap.key, cap.h - boxH, boxH, baseY, fade], [cap.key, 0, cap.roofH, baseY - cap.roofH, fade]]
            : [[cap.key, cap.h - boxH, boxH, baseY, fade], [cap.topKey, 0, cap.h - boxH, cap.y, fade || topBuilding || isNew(cap.topCell)]];
        return (
          <View key={`cap_${cap.index}`} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
            {pieces.map(([sp, sy, h, dy, f], i) => slice(`p${i}`, sp, sy, h, dy, { opacity: f ? 0.4 : 1 }))}
            {ledgeSeats && pieces.map(([sp, sy, h, dy], i) => slice(`d${i}`, sp, sy, h, dy, DARK))}
          </View>
        );
      })}
      {/* Crew screen: dark brick inner wall in every seat, joined across neighbours (the darkened
          castle art stays around it, so its outline and design still show). */}
      {ledgeSeats &&
        layout.seats.map((p) => {
          const near = (dx: number, dy: number) => layout.seats.some((q) => Math.abs(q.x - (p.x + dx)) < 4 && Math.abs(q.y - (p.y + dy)) < 4);
          const right = near(RIG_GEOM.colStep, 0) ? 12 : 0;
          // Reach down to the seat under it (overlapping it, even half a block across, as a
          // pyramid floor or the belfry sitting between floors), so the wall has no seam.
          let down = 0;
          for (const q of layout.seats) {
            if (Math.abs(q.x - p.x) >= p.w * 0.9 || q.y <= p.y) continue;
            const gap = q.y + 8 - (p.y + p.h - 4);
            if (gap > 0 && gap < RIG_GEOM.rowStep * 0.6) down = Math.max(down, gap + 1);
          }
          return (
            <View
              key={`brick_${p.cell}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: (p.x + 6) * k,
                top: (p.y + 8) * k,
                width: (p.w - 12 + right) * k,
                height: (p.h - 12 + down) * k,
                overflow: 'hidden',
                backgroundColor: '#1b1a1f',
              }}
            >
              <Image source={BRICK_TILE} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} resizeMode="repeat" />
            </View>
          );
        })}
      {/* Seats: a hero window in every block, tower window and wing; builder work; tap targets. */}
      {layout.seats.map((seat) => {
        const hero = occupants ? occupants[seat.cell] : undefined;
        const b = building && !isRigTowerTopCell(seat.cell) ? building[seat.cell] : undefined; // (a top shows its work over its whole art)
        const inner = (
          <>
            {ledgeSeats ? (
              <>
                <Ledge cx={(seat.w * k) / 2} top={seat.h * k * 0.8} w={seat.w * k * 0.62} selected={selectedIndex === seat.cell} />
                {hero && (
                  // (a little taller than the box: the head may rise into the open room above)
                  <RimImage
                    source={hero}
                    size={seat.h * k * 0.87}
                    style={{ position: 'absolute', left: seat.w * k * 0.5 - seat.h * k * 0.5, top: -seat.h * k * 0.06, width: seat.h * k, height: seat.h * k * 0.87 }}
                  />
                )}
              </>
            ) : (
              (hero || emptySeats) && <Seat k={k} hero={hero} />
            )}
            {b && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0 }}>
                <BuildingFx width={seat.w * k} height={seat.h * k} progress={b.progress} remSec={b.remSec} upgrade={b.upgrade} />
              </View>
            )}
            {/* (a tower's top shows its pick over its whole art: drawn with the tower below) */}
            {selectedIndex === seat.cell && !ledgeSeats && !isRigTowerTopCell(seat.cell) && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderWidth: 3, borderColor: '#ffd23f', borderRadius: 6 }} />
            )}
          </>
        );
        if (!onPressBox) {
          return hero || b || emptySeats || ledgeSeats ? <View key={`seat_${seat.cell}`} style={abs(seat)} pointerEvents="none">{inner}</View> : null;
        }
        return (
          <TouchableOpacity
            key={`seat_${seat.cell}`}
            ref={registerSeat ? (v) => registerSeat(seat.cell, v as unknown as React.ComponentRef<typeof View> | null) : undefined}
            activeOpacity={0.8}
            style={abs(seat)}
            onPress={() => onPressBox(seat.cell)}
            onLongPress={onLongPressBox ? () => onLongPressBox(seat.cell) : undefined}
            delayLongPress={260}
            onPressOut={onPressOutBox}
          >
            {inner}
          </TouchableOpacity>
        );
      })}
      {/* A big tower's top is its own piece: tapped, picked, built and upgraded apart from its base
          (the base is a seat above: it shows its own pick and build work). */}
      {layout.caps.map((cap) => {
        const hasTop = RIG_BIG_TOWERS.includes(cap.kind) && !!boxes[cap.topCell];
        const b = building ? building[cap.topCell] : undefined;
        if (!hasTop && !b) return null;
        const artH = RIG_CAP_ART_H[cap.kind] ?? RIG_GEOM.boxH;
        const q = { x: cap.x + RIG_CAP_GEOM.padX, y: cap.y + cap.h - artH, w: RIG_GEOM.boxW, h: artH - RIG_GEOM.boxH };
        const inner = (
          <>
            {b && <BuildingFx width={q.w * k} height={q.h * k} progress={b.progress} remSec={b.remSec} upgrade={b.upgrade} />}
            {selectedIndex === cap.topCell && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderWidth: 3, borderColor: '#ffd23f', borderRadius: 6 }} />
            )}
          </>
        );
        return onPressBox && cap.topBuilt && hasTop ? (
          <TouchableOpacity
            key={`tw_${cap.index}`}
            ref={registerSeat ? (v) => registerSeat(cap.topCell, v as unknown as React.ComponentRef<typeof View> | null) : undefined}
            activeOpacity={0.8}
            style={abs(q)}
            onPress={() => onPressBox(cap.topCell)}
            onLongPress={onLongPressBox ? () => onLongPressBox(cap.topCell) : undefined}
            delayLongPress={260}
            onPressOut={onPressOutBox}
          >
            {inner}
          </TouchableOpacity>
        ) : (
          <View key={`tw_${cap.index}`} pointerEvents="none" style={abs(q)}>
            {inner}
          </View>
        );
      })}
      {layout.ghosts.map((ghost) => lockedGhosts?.includes(ghost.cell) ? (
        <TouchableOpacity
          key={`ghost_${ghost.cell}`}
          activeOpacity={0.8}
          onPress={() => onPressGhost?.(ghost.cell)}
          style={{
            position: 'absolute',
            left: ghost.x * k,
            top: (ghost.y + extraTop) * k,
            width: ghost.w * k,
            height: ghost.h * k,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: 'rgba(251,146,60,0.9)',
            borderRadius: 6,
            backgroundColor: 'rgba(15,23,42,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ width: '34%', aspectRatio: 1, borderRadius: 999, backgroundColor: '#64748B', borderWidth: 2, borderColor: '#FB923C', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: Math.max(8, ghost.w * k * 0.16) }}>🔒</Text>
          </View>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          key={`ghost_${ghost.cell}`}
          activeOpacity={0.8}
          onPress={() => onPressGhost?.(ghost.cell)}
          style={{
            position: 'absolute',
            left: ghost.x * k,
            top: (ghost.y + extraTop) * k,
            width: ghost.w * k,
            height: ghost.h * k,
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: 'rgba(255,255,255,0.85)',
            borderRadius: 6,
            backgroundColor: 'rgba(255,255,255,0.12)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ width: '34%', aspectRatio: 1, borderRadius: 999, backgroundColor: '#3ecf5c', borderWidth: 2, borderColor: '#1F7A2C', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: '56%', height: '16%', backgroundColor: '#fff', borderRadius: 2 }} />
            <View style={{ position: 'absolute', width: '16%', height: '56%', backgroundColor: '#fff', borderRadius: 2 }} />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
