import React from 'react';
import { StyleProp, Text as RNText, TextProps, TextStyle } from 'react-native';

/**
 * One text look for the whole game. Screens choose size, colour and spacing; this file
 * decides everything that has to match everywhere: weight, highlight colours and
 * how the phone's own font settings are treated. Don't set textShadow* or import Text from
 * react-native in a screen: use these three instead.
 *
 *  - GameText:    headings, numbers, buttons
 *  - OutlineText: the same look, kept for screens that still use the old name
 *  - AppText:     small labels and body copy
 */

// Near-identical shades that had drifted apart between screens.
const GOLD = '#FFD03B';
const GREEN = '#7BEE6A';
const RED = '#FF6B5E';
const SOFT = '#D5E6EE';
const TEXT_COLORS: Record<string, string> = {
  '#fff': '#FFFFFF', '#f8fafc': '#FFFFFF', '#f1f5f9': '#FFFFFF',
  '#ffc21a': GOLD, '#fde047': GOLD, '#ffd24a': GOLD, '#ffd23f': GOLD, '#ffc93c': GOLD, '#facc15': GOLD, '#ffe27a': GOLD, '#fcd34d': GOLD,
  '#4ade80': GREEN, '#7cff6b': GREEN, '#8cf06a': GREEN, '#7af53c': GREEN, '#6cf03a': GREEN, '#86efac': GREEN,
  '#f87171': RED, '#ff5a4a': RED, '#ff6b5a': RED,
  '#cbd5e1': SOFT, '#e2e8f0': SOFT, '#d1e6ed': SOFT, '#d6e8ef': SOFT, '#e2eff4': SOFT, '#cbdbe1': SOFT, '#e6f1f5': SOFT,
  '#e1eff4': SOFT, '#cfe7ef': SOFT, '#cee5ed': SOFT, '#c4dfe9': SOFT,
};

/** The game's own font (Lilita One, SIL Open Font License; see assets/fonts). */
export const GAME_FONT = 'LilitaOne';
export const GAME_FONT_FILE = require('../../assets/fonts/LilitaOne-Regular.ttf');

type Tone = 'title' | 'body';
type Editable = { -readonly [K in keyof TextStyle]: TextStyle[K] };

// Plain recursive merge. StyleSheet.flatten on react-native-web can return
// styles it has already compiled, which hides the keys we need to read.
function mergeStyles(style: StyleProp<TextStyle>): TextStyle {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce<TextStyle>((acc, s) => ({ ...acc, ...mergeStyles(s as StyleProp<TextStyle>) }), {});
  return { ...(style as TextStyle) };
}

function resolve(style: StyleProp<TextStyle>, tone: Tone): TextStyle {
  const st: Editable = { ...mergeStyles(style) };
  // Flat text: no shadow anywhere in the game.
  delete st.textShadowColor;
  delete st.textShadowOffset;
  delete st.textShadowRadius;

  if (tone !== 'body' && st.color === undefined) st.color = '#FFFFFF';
  if (typeof st.color === 'string') st.color = TEXT_COLORS[st.color.toLowerCase()] ?? st.color;

  // One chunky game font everywhere. It has a single weight, so no weight is asked for
  // (Android would otherwise swap in the system font to find a bold one).
  if (!st.fontFamily) st.fontFamily = GAME_FONT;
  if (st.fontFamily === GAME_FONT) delete st.fontWeight;
  else {
    const w = Number(st.fontWeight);
    if (tone !== 'body' || w >= 800) st.fontWeight = '900';
    else if (st.fontWeight !== undefined || st.fontSize !== undefined) st.fontWeight = '700';
  }

  // No extra space above the letters on Android, so text sits centred in its button.
  st.includeFontPadding = false;

  // Slanted letters lean out of their own box and the phone cuts the overhang off
  // (the P of "MVP" read as an F, the S of "VS" lost its edge). Give them room on
  // both sides, and enough line height for the tall strokes.
  if (st.fontStyle === 'italic') {
    const size = typeof st.fontSize === 'number' ? st.fontSize : 14;
    const side = Math.ceil(size * 0.14);
    const hasPad = (k: keyof TextStyle) => st[k] !== undefined;
    if (!hasPad('padding') && !hasPad('paddingHorizontal') && !hasPad('paddingLeft') && !hasPad('paddingRight')) {
      st.paddingHorizontal = side;
    }
    const minLine = Math.ceil(size * 1.25);
    if (typeof st.lineHeight !== 'number' || st.lineHeight < minLine) st.lineHeight = minLine;
  }
  return st;
}

type GameTextProps = Omit<TextProps, 'style'> & { style?: StyleProp<TextStyle> };

const make = (tone: Tone): React.FC<GameTextProps> => {
  const Comp: React.FC<GameTextProps> = ({ style, children, ...rest }) => (
    // The layout is fixed-size, so the phone's font-size setting must not stretch it.
    <RNText allowFontScaling={false} {...rest} style={resolve(style, tone)}>
      {children}
    </RNText>
  );
  return Comp;
};

export const GameText = make('title');
export const AppText = make('body');

/** `strokeWidth` is what the old black outline used; it no longer changes the look. */
export const OutlineText: React.FC<GameTextProps & { strokeWidth?: number }> = ({ strokeWidth: _unused, ...props }) => (
  <GameText {...props} />
);
