import React from 'react';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';

/** Shield / bomb battle-power icons (same art as the battle buttons). */
export function PowerIcon({ kind, size }: { kind: 'shield' | 'bomb'; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {kind === 'shield' ? (
        <>
          <Defs>
            <SvgGrad id="psh" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F4F8FF" />
              <Stop offset="1" stopColor="#B9CCE8" />
            </SvgGrad>
          </Defs>
          <Path d="M20 3 L34 8 V19 C34 28 28 34 20 37 C12 34 6 28 6 19 V8 Z" fill="#0B1B3A" />
          <Path d="M20 6 L31 10 V19 C31 26.5 26 31.5 20 34 C14 31.5 9 26.5 9 19 V10 Z" fill="url(#psh)" />
          <Path d="M20 6 V34 C14 31.5 9 26.5 9 19 V10 Z" fill="#8FB0DE" opacity={0.55} />
          <Path d="M20 12 L22.2 17 L27.5 17.4 L23.4 20.8 L24.8 26 L20 23.1 L15.2 26 L16.6 20.8 L12.5 17.4 L17.8 17 Z" fill="#F5B82E" stroke="#8A5A00" strokeWidth={1} />
        </>
      ) : (
        <>
          <Path d="M26 12 C29 7 33 6 35 4" stroke="#6B4A2A" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Circle cx={35.5} cy={4} r={3.2} fill="#FFE066" />
          <Circle cx={35.5} cy={4} r={1.6} fill="#FFFFFF" />
          <Rect x={21} y={9} width={9} height={7} rx={1.5} transform="rotate(35 25.5 12.5)" fill="#3A3F4A" stroke="#0B0D12" strokeWidth={1.4} />
          <Circle cx={18} cy={24} r={13} fill="#0B0D12" />
          <Circle cx={18} cy={24} r={11} fill="#2C313C" />
          <Circle cx={13.5} cy={19.5} r={3.6} fill="#FFFFFF" opacity={0.35} />
        </>
      )}
    </Svg>
  );
}
