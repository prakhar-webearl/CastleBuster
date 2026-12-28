import React from 'react';
import { Image, View } from 'react-native';

const BRICK_TILE = require('../../assets/cars/rig_brick_tile.png');
const TILE = { w: 88, h: 44 };

/** Crew screen: a black copy laid over each piece of a castle or tank darkens it but keeps its design. */
export const DARK = { tintColor: '#07070a', opacity: 0.72 };

/**
 * A piece of the dark brick wall inside an opened castle or tank (screen px). The bricks go on from
 * one piece to the next, so pieces that touch are one wall.
 */
export function InnerWall({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const dx = x % TILE.w, dy = y % TILE.h;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', backgroundColor: '#1b1a1f' }}>
      <Image source={BRICK_TILE} style={{ position: 'absolute', left: -dx, top: -dy, width: w + dx, height: h + dy }} resizeMode="repeat" />
    </View>
  );
}

/** Small wooden ledge a hero stands on (top surface at `top`). */
export function Ledge({ cx, top, w, selected }: { cx: number; top: number; w: number; selected?: boolean }) {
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
