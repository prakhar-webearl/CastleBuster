import React from 'react';
import { StyleProp, View, ViewProps, ViewStyle } from 'react-native';

/** One colour a little below the first of a button's shades: `[light, dark]` -> flat fill. */
export function flatColor(colors: readonly string[]): string {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const from = rgb(colors[0]);
  const to = rgb(colors[colors.length - 1]);
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * 0.35)).join(',')})`;
}

/** Button face: a single flat colour. Buttons have no gradient, shine, bottom lip or drop shadow. */
export function FlatFill({
  colors,
  style,
  children,
  ...rest
}: ViewProps & { colors: readonly string[]; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  return (
    <View {...rest} style={[style, { backgroundColor: flatColor(colors) }]}>
      {children}
    </View>
  );
}
