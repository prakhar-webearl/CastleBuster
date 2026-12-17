import React from 'react';
import { Image, ImageProps, StyleSheet, View } from 'react-native';

/**
 * A hero picture with a thin rim of warm-white light round it (the same look as in battle), so
 * it stands off dark rooms and bricks. The rim is the picture itself, tinted, drawn a little off
 * in eight directions behind it.
 */
const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]);
export const RIM_COLOR = 'rgba(255,246,222,0.9)';

export default function RimImage({ size, style, source, resizeMode = 'contain', ...rest }: ImageProps & { size: number }) {
  const r = Math.max(1, size * 0.022);
  const flat = StyleSheet.flatten(style) || {};
  const { width, height, ...outer } = flat as { width?: number; height?: number };
  const w = width ?? size;
  const h = height ?? size;
  return (
    <View style={[outer, { width: w, height: h }]} pointerEvents="none">
      {DIRS.map(([dx, dy], i) => (
        <Image
          key={i}
          source={source}
          resizeMode={resizeMode}
          style={{ position: 'absolute', left: dx * r, top: dy * r, width: w, height: h, tintColor: RIM_COLOR }}
        />
      ))}
      <Image {...rest} source={source} resizeMode={resizeMode} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} />
    </View>
  );
}
