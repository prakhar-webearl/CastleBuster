import React from 'react';
import Svg, { Defs, G, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { PlayerRank } from '../features/ranks';

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.46 : r;
    return `${(cx + q * Math.cos(a)).toFixed(2)},${(cy + q * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
const CAPTAIN_STAR = star(16, 15.2, 7.6);
const VANGUARD_STAR = star(16, 11.6, 6);
const CHAMPION_STAR = star(16, 15, 8.4);
const WING = 'M7 9 L-5 6 L-2.6 11.2 L-4 12.4 L-0.6 16 L-1.6 17.8 L7 21.5 Z';

/** A white line with an edge of the badge's dark colour. */
const Line = ({ d, edge, w, color = '#FFFFFF' }: { d: string; edge: string; w: number; color?: string }) => (
  <>
    <Path d={d} fill="none" stroke={edge} strokeWidth={w + 2.4} strokeLinecap="round" strokeLinejoin="round" />
    <Path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </>
);
const Chevron = ({ y, edge }: { y: number; edge: string }) => <Line d={`M9.5 ${y + 4.2} L16 ${y} L22.5 ${y + 4.2}`} edge={edge} w={2.9} />;
const Star = ({ points, edge, color = '#FFFFFF' }: { points: string; edge: string; color?: string }) => (
  <Polygon points={points} fill={color} stroke={edge} strokeWidth={1.2} strokeLinejoin="round" />
);

/** What is on the shield. */
function Emblem({ name, edge }: { name: PlayerRank['name']; edge: string }) {
  switch (name) {
    case 'Recruit':
      return <Chevron y={12.6} edge={edge} />;
    case 'Soldier':
      return <><Chevron y={9.4} edge={edge} /><Chevron y={15.8} edge={edge} /></>;
    case 'Knight':
      return <><Chevron y={6.8} edge={edge} /><Chevron y={12.4} edge={edge} /><Chevron y={18} edge={edge} /></>;
    case 'Captain':
      return <Star points={CAPTAIN_STAR} edge={edge} />;
    case 'Vanguard':
      return <><Star points={VANGUARD_STAR} edge={edge} /><Chevron y={18.4} edge={edge} /></>;
    case 'Champion':
      return <Star points={CHAMPION_STAR} edge={edge} color="#FFE27A" />;
    case 'Warlord':
      return (
        <>
          <Line d="M9 8.5 L21.5 21" edge={edge} w={2.8} />
          <Line d="M23 8.5 L10.5 21" edge={edge} w={2.8} />
          <Line d="M17.6 21.8 L22.3 17.1" edge={edge} w={2.2} color="#FFD66B" />
          <Line d="M14.4 21.8 L9.7 17.1" edge={edge} w={2.2} color="#FFD66B" />
        </>
      );
    case 'Legend':
      return <Path d="M8.6 20.5 L7.6 11.2 L12.2 14.6 L16 8.4 L19.8 14.6 L24.4 11.2 L23.4 20.5 Z" fill="#FFFFFF" stroke={edge} strokeWidth={1.7} strokeLinejoin="round" />;
  }
}

/** The shield of a rank (features/ranks.ts), before its name. `size` is its height; the high ranks are wider, for their wings. */
export const RankBadge: React.FC<{ rank: PlayerRank; size: number }> = ({ rank, size }) => {
  const { name, light, main, edge, wings } = rank;
  const w = wings ? 44 : 28;
  return (
    <Svg width={(size * w) / 32} height={size} viewBox={`${wings ? -6 : 2} 0 ${w} 32`}>
      <Defs>
        <LinearGradient id={`rank${name}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={main} />
        </LinearGradient>
      </Defs>
      {wings ? (
        <>
          <Path d={WING} fill={wings} stroke={edge} strokeWidth={1.8} strokeLinejoin="round" />
          <G transform="translate(32 0) scale(-1 1)">
            <Path d={WING} fill={wings} stroke={edge} strokeWidth={1.8} strokeLinejoin="round" />
          </G>
        </>
      ) : null}
      <Path d="M16 1.6 L28 5 V16 C28 23.4 22.6 28 16 30.6 C9.4 28 4 23.4 4 16 V5 Z" fill={`url(#rank${name})`} stroke={edge} strokeWidth={2.2} strokeLinejoin="round" />
      <Path d="M16 4.6 L25.2 7.2 V10" fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
      <Emblem name={name} edge={edge} />
    </Svg>
  );
};
