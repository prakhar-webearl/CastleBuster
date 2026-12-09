import React from 'react';
import { Image, ImageSourcePropType, StyleProp, TouchableOpacity, View, ViewStyle } from 'react-native';
import { RIG_GEOM, RIG_PART_SPRITES } from '../features/castle/warRigParts';
import { RIG_CAP_SPRITES } from '../features/castle/rigCaps';
import { getRigLayout, RigBoxes, WAR_RIG_PLAYER_FLIP } from '../features/castle/warRigsConfig';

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
  /** Show an open hatch in every box, even empty ones (crew seating screen). */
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

/** The player's war rig: the tank hull with its deck boxes, assembled from part sprites. */
export default function WarRigView({ boxes, width, onPressBox, selectedIndex, ghostCells, onPressGhost, style, occupants, showSeats }: Props) {
  const layout = getRigLayout(boxes, onPressGhost ? ghostCells ?? [] : []);
  const extraTop = 0;
  const k = width / layout.width;
  const height = layout.height * k;
  const flip = WAR_RIG_PLAYER_FLIP ? { transform: [{ scaleX: -1 }] } : null;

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
        const img = (
          <>
            <Image source={RIG_PART_SPRITES[p.key]} style={{ width: '100%', height: '100%' }} resizeMode="stretch" />
            {(hero || showSeats) && <Seat k={k} hero={hero} />}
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
