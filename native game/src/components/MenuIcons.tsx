import React from 'react';
import { Image, StyleProp, TextStyle, View, ViewStyle } from 'react-native';
import { AppText as Text } from './GameText';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

/**
 * Cartoon menu icons drawn in SVG, so they look the same on every phone
 * (emoji differ per device and some, like 🪙, render grey). All share a
 * 24x24 box, a near-black outline and a light highlight, matching the HUD.
 */
const INK = '#0A0A12';

type IconProps = { size: number };



export const HammerIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <G stroke={INK} strokeWidth={1.5} strokeLinejoin="round">
      <Path d="M10.2 9.6 3 16.8a1.8 1.8 0 0 0 2.5 2.5l7.2-7.2z" fill="#A9652B" />
      <Path d="M9 5.5 13.5 2l2.2 2.2 1.3-.5 3.3 3.3-.5 1.3 1.2 1.2-3.2 3.2-1.2-1.2-1.4.4L11 8.2l.4-1.4z" fill="#9AA6B8" />
    </G>
    <Path d="M13.6 3.6l1.5 1.5" stroke="#E2E8F0" strokeWidth={1.3} strokeLinecap="round" />
  </Svg>
);

export const MapIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M2.5 5.5 8.5 3l7 2.5 6-2.5v15.5l-6 2.5-7-2.5-6 2.5z" fill="#F4E1B0" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    <Path d="M8.5 3v15.5M15.5 5.5V21" stroke="#C9AE72" strokeWidth={1.2} />
    <Path d="M5 15.5c2-1 3.5-4 6.5-3s3.5-4 6-5" stroke="#E53935" strokeWidth={1.5} strokeDasharray="1.6 1.6" fill="none" strokeLinecap="round" />
    <Path d="M16.8 5.3l2.4 2.4M19.2 5.3l-2.4 2.4" stroke="#E53935" strokeWidth={1.7} strokeLinecap="round" />
  </Svg>
);

export const GiftIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <G stroke={INK} strokeWidth={1.5} strokeLinejoin="round">
      <Path d="M12 7.5C10 3 6 3.5 6.5 6s5.5 1.5 5.5 1.5 5.5 1 5.5-1.5S14 3 12 7.5z" fill="#FFC531" />
      <Rect x={4} y={11.5} width={16} height={10} rx={1.5} fill="#E53935" />
      <Rect x={2.5} y={7.5} width={19} height={4.5} rx={1.3} fill="#FF5A4F" />
      <Rect x={10.2} y={7.5} width={3.6} height={14} fill="#FFC531" />
    </G>
    <Path d="M5 9.2h4" stroke="#FFB4AE" strokeWidth={1.3} strokeLinecap="round" />
  </Svg>
);


/**
 * Game-wide coin / gem / settings / trophy / wood / crew art, taken from assets/common/svgs/*.svg
 * (each SVG wraps one PNG, extracted to assets/common/icons/). Use these
 * everywhere instead of the 🪙 / 💎 / ⚙️ / 🏆 / 🪵 emoji so every screen matches.
 */
export const ICON_IMAGES = {
  coin: require('../../assets/common/icons/coin.png'),
  gem: require('../../assets/common/icons/gem.png'),
  settings: require('../../assets/common/icons/settings.png'),
  trophy: require('../../assets/common/icons/ranking.png'),
  wood: require('../../assets/common/icons/wood.png'),
  crew: require('../../assets/common/icons/crew.png'),
  home: require('../../assets/common/icons/home.png'),
  forgeGears: require('../../assets/common/icons/forge_gears.png'),
  forgeAnvil: require('../../assets/common/icons/forge_anvil.png'),
  forgeSack: require('../../assets/common/icons/forge_sack.png'),
  lock: require('../../assets/common/icons/lock.png'),
  castle: require('../../assets/common/icons/castle.png'),
  units: require('../../assets/common/icons/units.png'),
  swords: require('../../assets/common/icons/swords.png'),
  shopLocked: require('../../assets/common/icons/shop_locked.png'),
} as const;

export type ResourceIconName = keyof typeof ICON_IMAGES;

export const ResIcon: React.FC<{ name: ResourceIconName; size: number; style?: StyleProp<any> }> = ({ name, size, style }) => (
  <Image source={ICON_IMAGES[name]} style={[{ width: size, height: size }, style]} resizeMode="contain" />
);

export const CoinIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="coin" size={size} />;
export const GemIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="gem" size={size} />;
export const GearIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="settings" size={size} />;
export const TrophyIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="trophy" size={size} />;
export const WoodIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="wood" size={size} />;
export const CrewIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="crew" size={size} />;

/**
 * "Upgrade [coin] 120" style label: optional text before the icon, the icon,
 * then the value. Laid out as a row so the icon lines up on web and native.
 */
export const IconLabel: React.FC<{
  icon: ResourceIconName;
  size: number;
  before?: React.ReactNode;
  children?: React.ReactNode;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  TextComponent?: React.ComponentType<any>;
  numberOfLines?: number;
}> = ({ icon, size, before, children, textStyle, style, TextComponent = Text, numberOfLines }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, style]}>
    {before !== undefined && before !== '' && (
      <TextComponent style={textStyle} numberOfLines={numberOfLines}>
        {before}{' '}
      </TextComponent>
    )}
    <ResIcon name={icon} size={size} />
    {children !== undefined && children !== '' && (
      <TextComponent style={textStyle} numberOfLines={numberOfLines}>
        {' '}{children}
      </TextComponent>
    )}
  </View>
);

/* ---------- Home HUD icons (match the home reference: glossy, coloured) ---------- */

export const LockIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="lock" size={size} />;

export const MailIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <G transform="rotate(-12 12 12)">
      <Rect x={2.2} y={5.6} width={19.6} height={13.6} rx={1.6} fill="#F7DFAE" stroke="#181A20" strokeWidth={1.3} />
      <Path d="M2.6 6.4 12 13.4l9.4-7" fill="none" stroke="#9A6B32" strokeWidth={1.3} strokeLinejoin="round" />
      <Path d="M2.6 18.6 9.4 12M21.4 18.6 14.6 12" stroke="#D1AA6B" strokeWidth={1} />
      <Circle cx={12} cy={13.2} r={2.6} fill="#D8312A" stroke="#181A20" strokeWidth={0.9} />
      <Circle cx={11.3} cy={12.5} r={0.8} fill="#F27A72" />
    </G>
  </Svg>
);

export const CogIcon: React.FC<IconProps> = ({ size }) => {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="#111318" stroke="#111318" strokeWidth={2.2} strokeLinejoin="round">
        {teeth.map((a) => (
          <Rect key={`o${a}`} x={10.2} y={1.6} width={3.6} height={5} rx={0.9} transform={`rotate(${a} 12 12)`} />
        ))}
        <Circle cx={12} cy={12} r={7.4} />
      </G>
      <G fill="#FFFFFF">
        {teeth.map((a) => (
          <Rect key={a} x={10.2} y={1.6} width={3.6} height={5} rx={0.9} transform={`rotate(${a} 12 12)`} />
        ))}
        <Circle cx={12} cy={12} r={7.4} />
      </G>
      <Circle cx={12} cy={12} r={3.1} fill="#1D2028" stroke="#111318" strokeWidth={1.1} />
    </Svg>
  );
};

export const TrophyPodiumIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Defs>
      <LinearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFE27A" />
        <Stop offset="1" stopColor="#E3A21A" />
      </LinearGradient>
    </Defs>
    {/* cup */}
    <Path d="M8 1.4h8v3.6a4 4 0 0 1-8 0z" fill="url(#tg)" stroke="#A86F0A" strokeWidth={0.7} />
    <Path d="M8 2.4H5.8a2.2 2.2 0 0 0 2.6 3.4M16 2.4h2.2a2.2 2.2 0 0 1-2.6 3.4" fill="none" stroke="#E3A21A" strokeWidth={1} />
    <Rect x={11.1} y={8.7} width={1.8} height={1.8} fill="#D4951A" />
    <Rect x={9.4} y={10.3} width={5.2} height={1.3} rx={0.4} fill="#C98A14" />
    {/* podium */}
    <Rect x={8.4} y={12} width={7.2} height={9.6} rx={0.6} fill="#F2B430" stroke="#B27A10" strokeWidth={0.6} />
    <Rect x={2} y={15} width={6.6} height={6.6} rx={0.6} fill="#8FC3F2" stroke="#4F87BF" strokeWidth={0.6} />
    <Rect x={15.4} y={16.4} width={6.6} height={5.2} rx={0.6} fill="#F08A3C" stroke="#B5561A" strokeWidth={0.6} />
    <Path d="M12.4 14.2v5" stroke="#8A5806" strokeWidth={1.3} strokeLinecap="round" />
    <Path d="M11.5 15l0.9-0.8" stroke="#8A5806" strokeWidth={1.1} strokeLinecap="round" />
    <Path d="M4.6 17.4h1.6l-1.6 2h1.6" fill="none" stroke="#2F5E8F" strokeWidth={0.9} />
    <Path d="M18 18.2h1.6l-0.9 0.9 0.9 0.9H18" fill="none" stroke="#7A3510" strokeWidth={0.9} />
  </Svg>
);

export const CastleIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="castle" size={size} />;

export const KnightIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="units" size={size} />;

export const ChestIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M3 10.4a9 5.6 0 0 1 18 0v1.4H3z" fill="#6A7383" stroke="#9AA3B2" strokeWidth={0.9} />
    <Rect x={3} y={11.8} width={18} height={9.2} rx={1.4} fill="#555E6E" stroke="#9AA3B2" strokeWidth={0.9} />
    <Path d="M7 5.6v15.4M17 5.6v15.4" stroke="#8C95A4" strokeWidth={1.4} />
  </Svg>
);

export const SwordsIcon: React.FC<IconProps> = ({ size }) => <ResIcon name="swords" size={size} />;

export const AnvilIcon: React.FC<IconProps> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M2 8.4h15.4c0 2.6 2 3.6 4.6 3.6v1.4h-6.6l-1.8 2.4h-6L5.8 13.4C3.4 13.4 2 11.4 2 8.4z" fill="#8C96A6" stroke="#C3CAD5" strokeWidth={0.9} strokeLinejoin="round" />
    <Path d="M8.4 15.8h7l1.4 4.6H7z" fill="#6C7686" stroke="#C3CAD5" strokeWidth={0.9} strokeLinejoin="round" />
    <Path d="M15 2.4 10.2 7.2" stroke="#8A5A1E" strokeWidth={1.8} strokeLinecap="round" />
    <Rect x={13.6} y={0.6} width={6} height={3.2} rx={0.8} transform="rotate(45 16.6 2.2)" fill="#A9B2C0" />
  </Svg>
);
