import React from 'react';
import { Image, StyleProp, TouchableOpacity, View, ViewStyle } from 'react-native';
import { RIG_GEOM, RIG_PART_SPRITES } from '../features/castle/warRigParts';
import { getNextSlotRect, getRigLayout, RigBoxes, WAR_RIG_PLAYER_FLIP } from '../features/castle/warRigsConfig';

interface Props {
  boxes: RigBoxes;
  /** Rendered width of the tank; height follows from how many rows of boxes it has. */
  width: number;
  /** Builder mode: tap a box to inspect / upgrade it. */
  onPressBox?: (index: number) => void;
  selectedIndex?: number | null;
  /** Builder mode: show where the next box goes, tappable. */
  onPressNextSlot?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Height a WarRigView will take for a given width (without the builder's ghost slot). */
export function getWarRigViewHeight(boxes: RigBoxes, width: number) {
  const layout = getRigLayout(boxes);
  return (layout.height * width) / layout.width;
}

/** The player's war rig: the tank hull with its deck boxes, assembled from part sprites. */
export default function WarRigView({ boxes, width, onPressBox, selectedIndex, onPressNextSlot, style }: Props) {
  const layout = getRigLayout(boxes);
  const ghost = onPressNextSlot ? getNextSlotRect(boxes) : null;
  // A ghost slot on a new row sits above the current top: make room for it.
  const extraTop = ghost && ghost.y < 0 ? -ghost.y : 0;
  const k = width / layout.width;
  const height = (layout.height + extraTop) * k;
  const flip = WAR_RIG_PLAYER_FLIP ? { transform: [{ scaleX: -1 }] } : null;

  return (
    <View style={[{ width, height }, flip, style]} pointerEvents="box-none">
      <Image
        source={RIG_PART_SPRITES.hull}
        style={{ position: 'absolute', left: 0, top: (layout.hullY + extraTop) * k, width, height: (layout.height - layout.hullY) * k }}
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
        const img = <Image source={RIG_PART_SPRITES[p.key]} style={{ width: '100%', height: '100%' }} resizeMode="stretch" />;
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
      {ghost && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressNextSlot}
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
      )}
    </View>
  );
}
