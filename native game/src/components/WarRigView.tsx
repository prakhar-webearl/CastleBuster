import React from 'react';
import { Image, ImageSourcePropType, StyleProp, TouchableOpacity, View, ViewStyle } from 'react-native';
import { RIG_GEOM, RIG_PART_SPRITES } from '../features/castle/warRigParts';
import { RIG_CAP_SPRITES } from '../features/castle/rigCaps';
import { getRigLayout, getRigSlot, RigBoxes, WAR_RIG_PLAYER_FLIP } from '../features/castle/warRigsConfig';

const BRICK_TILE = require('../../assets/cars/rig_brick_tile.png');
import BuildingFx from './BuildingFx';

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
  style?: StyleProp<ViewStyle>;
  /** Crew portraits seated inside boxes, keyed by box index. */
  occupants?: Record<number, ImageSourcePropType | undefined>;
  /** Boxes under construction (cell index -> progress 0..1 and seconds left): shows the builder at work. */
  building?: Record<number, { progress: number; remSec: number }>;
  /** Crew seating screen: the boxes open up into one dark brick room (same look as your
   *  turn in battle) and every hero stands on a ledge, even empty seats get a ledge. */
  showSeats?: boolean;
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
        borderColor: 'rgba(0,0,0,0.85)',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'flex-end',
      }}
    >
      {hero && <Image source={hero} style={{ width: '130%', height: '118%', marginBottom: -4 }} resizeMode="contain" />}
    </View>
  );
}

/** Height a WarRigView will take for a given width (without the builder's ghost slot). */
export function getWarRigViewHeight(boxes: RigBoxes, width: number) {
  const layout = getRigLayout(boxes);
  return (layout.height * width) / layout.width;
}

/**
 * Width to draw the rig at inside a maxW x maxH box, on one shared scale: a full-length
 * (5-column) hull would be maxW wide, so a rig with few boxes looks small and grows as
 * boxes are added; tall rigs shrink to fit the height.
 */
export function getWarRigFitWidth(boxes: RigBoxes, maxW: number, maxH: number, ghostCells: number[] = []) {
  const layout = getRigLayout(boxes, ghostCells);
  const k = Math.min(maxW / RIG_GEOM.hullW, maxH / layout.height);
  return layout.width * k;
}

/** Small wooden ledge a hero stands on (top surface at `top`). */
function Ledge({ cx, top, w, selected }: { cx: number; top: number; w: number; selected?: boolean }) {
  const t = Math.max(3, w * 0.09);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: cx - w / 2, top, width: w, height: t * 2.6 }}>
      <View style={{ position: 'absolute', left: w * 0.18 - 2, top: t, width: 4, height: t * 1.5, backgroundColor: '#3c2616', borderWidth: 1, borderColor: '#0b0603' }} />
      <View style={{ position: 'absolute', right: w * 0.18 - 2, top: t, width: 4, height: t * 1.5, backgroundColor: '#3c2616', borderWidth: 1, borderColor: '#0b0603' }} />
      <View
        style={{
          position: 'absolute', left: 0, right: 0, top: 0, height: t, borderRadius: 2,
          backgroundColor: selected ? '#d97706' : '#7c4a26',
          borderWidth: selected ? 1.6 : 1.2, borderColor: selected ? '#fde047' : '#0b0603',
        }}
      />
    </View>
  );
}

/** The player's war rig: the tank hull with its deck boxes, assembled from part sprites. */
export default function WarRigView({ boxes, width, onPressBox, selectedIndex, ghostCells, onPressGhost, style, occupants, showSeats, building }: Props) {
  const layout = getRigLayout(boxes, onPressGhost ? ghostCells ?? [] : []);
  const extraTop = 0;
  const k = width / layout.width;
  const height = layout.height * k;
  const flip = WAR_RIG_PLAYER_FLIP ? { transform: [{ scaleX: -1 }] } : null;

  if (showSeats) {
    // Open room: black silhouette of the boxes, brick inner wall, heroes on ledges.
    const at = new Set(layout.parts.map((p) => p.index));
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
        {layout.parts.map((p) => (
          <Image
            key={`sil_${p.index}`}
            source={RIG_PART_SPRITES[p.key]}
            pointerEvents="none"
            style={{ position: 'absolute', left: p.x * k, top: p.y * k, width: p.w * k, height: p.h * k, tintColor: '#050507' }}
            resizeMode="stretch"
          />
        ))}
        {layout.caps.map((cap) => (
          <Image
            key={`csil_${cap.col}`}
            source={RIG_CAP_SPRITES[cap.kind]}
            pointerEvents="none"
            style={{ position: 'absolute', left: cap.x * k, top: cap.y * k, width: cap.w * k, height: cap.h * k, tintColor: '#050507' }}
            resizeMode="stretch"
          />
        ))}
        {/* 2. brick inner wall, joined across neighbouring boxes */}
        {layout.parts.map((p) => {
          const { col, row } = getRigSlot(p.index);
          const right = at.has(p.index + 1) && getRigSlot(p.index + 1).row === row ? 12 : 0;
          const up = layout.parts.some((q) => { const sq = getRigSlot(q.index); return sq.col === col && sq.row === row + 1; }) ? 8 : 0;
          const bodyTop = (p.y + p.h - RIG_GEOM.boxH) * k;
          return (
            <View
              key={`brick_${p.index}`}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: (p.x + 4) * k,
                top: bodyTop + (4 - up) * k,
                width: (p.w - 8 + right) * k,
                height: (RIG_GEOM.boxH - 6 + up) * k,
                overflow: 'hidden',
                backgroundColor: '#1b1a1f',
              }}
            >
              <Image source={BRICK_TILE} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} resizeMode="repeat" />
            </View>
          );
        })}
        {/* 3. ledges + heroes */}
        {layout.parts.map((p) => {
          const hero = occupants ? occupants[p.index] : undefined;
          const cx = (p.x + p.w / 2) * k;
          const feet = (p.y + p.h) * k - bodyH * 0.2;
          return (
            <React.Fragment key={`seat_${p.index}`}>
              <Ledge cx={cx} top={feet} w={p.w * k * 0.62} selected={selectedIndex === p.index} />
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
          layout.parts.map((p) => (
            <TouchableOpacity
              key={`tap_${p.index}`}
              activeOpacity={0.7}
              onPress={() => onPressBox(p.index)}
              style={{ position: 'absolute', left: p.x * k, top: (p.y + p.h - RIG_GEOM.boxH) * k, width: p.w * k, height: bodyH }}
            >
              {selectedIndex === p.index && (
                <View pointerEvents="none" style={{ flex: 1, borderWidth: 3, borderColor: '#ffd23f', borderRadius: 6 }} />
              )}
            </TouchableOpacity>
          ))}
      </View>
    );
  }

  return (
    <View style={[{ width, height }, flip, style]} pointerEvents="box-none">
      <Image
        source={RIG_PART_SPRITES[layout.hullKey]}
        style={{ position: 'absolute', left: layout.hullX * k, top: (layout.hullY + extraTop) * k, width: layout.hullW * k, height: (layout.height - layout.hullY) * k }}
        resizeMode="stretch"
      />
      {layout.parts.map((p) => {
        const box = {
          position: 'absolute' as const,
          left: p.x * k,
          top: (p.y + extraTop) * k,
          width: p.w * k,
          height: p.h * k,
        };
        const hero = occupants ? occupants[p.index] : undefined;
        const b = building ? building[p.index] : undefined;
        const img = (
          <>
            <Image source={RIG_PART_SPRITES[p.key]} style={{ width: '100%', height: '100%', opacity: b ? 0.4 : 1 }} resizeMode="stretch" />
            {(hero || showSeats) && <Seat k={k} hero={hero} />}
            {b && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: RIG_GEOM.boxH * k }}>
                <BuildingFx width={p.w * k} height={RIG_GEOM.boxH * k} progress={b.progress} remSec={b.remSec} compact={RIG_GEOM.boxH * k < 40} />
              </View>
            )}
          </>
        );
        if (!onPressBox) {
          return <View key={p.index} style={box} pointerEvents="none">{img}</View>;
        }
        const selected = selectedIndex === p.index;
        return (
          <TouchableOpacity key={p.index} activeOpacity={0.8} style={box} onPress={() => onPressBox(p.index)}>
            {img}
            {selected && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: RIG_GEOM.boxH * k,
                  borderWidth: 3,
                  borderColor: '#ffd23f',
                  borderRadius: 6,
                }}
              />
            )}
          </TouchableOpacity>
        );
      })}
      {/* Roof caps sit over their column's top box (drawn after the boxes). */}
      {layout.caps.map((cap) => (
        <Image
          key={`cap_${cap.col}`}
          source={RIG_CAP_SPRITES[cap.kind]}
          pointerEvents="none"
          style={{ position: 'absolute', left: cap.x * k, top: (cap.y + extraTop) * k, width: cap.w * k, height: cap.h * k }}
          resizeMode="stretch"
        />
      ))}
      {layout.ghosts.map((ghost) => (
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
          <View style={{ width: '34%', aspectRatio: 1, borderRadius: 999, backgroundColor: '#3ecf5c', borderWidth: 2, borderColor: '#14361c', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: '56%', height: '16%', backgroundColor: '#fff', borderRadius: 2 }} />
            <View style={{ position: 'absolute', width: '16%', height: '56%', backgroundColor: '#fff', borderRadius: 2 }} />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
