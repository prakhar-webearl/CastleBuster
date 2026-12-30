import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useResponsive } from '../utils/responsive';

/** Light rays from one point: every second slice of a circle, long enough to pass the card's edges. */
function rays(cx: number, cy: number, length: number, count: number): string {
  const step = (Math.PI * 2) / count;
  const at = (a: number) => `${(cx + Math.cos(a) * length).toFixed(1)} ${(cy + Math.sin(a) * length).toFixed(1)}`;
  return Array.from({ length: count / 2 }, (_, i) => {
    const a = i * 2 * step - Math.PI / 2 - step / 2;
    return `M${cx} ${cy}L${at(a)}L${at(a + step)}Z`;
  }).join('');
}

/** Four-pointed sparkle. */
const spark = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

/** Sparkles around the podium: part of the width, height over the light's middle in part of the space there, size. */
const SPARKS = [[0.11, 0.24, 8], [0.25, 0.42, 5], [0.78, 0.46, 6], [0.9, 0.18, 8], [0.35, 0.3, 4], [0.67, 0.26, 4], [0.05, -0.12, 5], [0.95, -0.14, 5]];

/**
 * Blue back in the game's menu colours, with golden light, of the two ranking cards. Fills its parent; the parent cuts the corners.
 * podium: the light stands behind the winner, `lightUp` above the card's foot. list: it comes from the top corner, softer, as text lies on it.
 */
export const ChampionBackdrop: React.FC<{ look: 'podium' | 'list'; lightUp?: number }> = ({ look, lightUp = 0 }) => {
  const { s } = useResponsive();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const podium = look === 'podium';
  const cx = podium ? w / 2 : w * 0.9;
  const cy = podium ? h - lightUp : 0;
  const glow = podium ? s(170) : s(230);
  const strength = podium ? 0.7 : 0.32;
  const art = useMemo(
    () => ({
      rays: rays(cx, cy, w + h, podium ? 24 : 28),
      sparks: podium ? SPARKS.map(([x, y, r]) => spark(x * w, cy - y * cy, s(r))).join('') : '',
    }),
    [cx, cy, w, h, podium, s],
  );
  const glowId = `champGlow_${look}`;
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((old) => (old.w === width && old.h === height ? old : { w: width, h: height }));
      }}
    >
      <LinearGradient colors={['#3F54A6', '#2A3878', '#171F48']} style={StyleSheet.absoluteFill} />
      {w > 0 && (
        <Svg style={StyleSheet.absoluteFill} width={w} height={h}>
          <Defs>
            <RadialGradient id={glowId} cx={cx} cy={cy} r={glow} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#FFD65A" stopOpacity={strength} />
              <Stop offset="0.45" stopColor="#F08A2C" stopOpacity={strength * 0.35} />
              <Stop offset="1" stopColor="#F08A2C" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Path d={art.rays} fill="#A9C0FF" fillOpacity={podium ? 0.17 : 0.1} />
          <Circle cx={cx} cy={cy} r={glow} fill={`url(#${glowId})`} />
          {art.sparks ? <Path d={art.sparks} fill="#FFF3C4" fillOpacity={0.9} /> : null}
        </Svg>
      )}
    </View>
  );
};
