import React from 'react';
import { Image, StyleProp, TextStyle, View, ViewStyle } from 'react-native';
import { AppText as Text } from './GameText';
import Svg, { G, Path, Rect } from 'react-native-svg';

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
