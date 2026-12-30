import React from 'react';
import { Platform, StyleProp, StyleSheet, Text as RNText, TextProps, TextStyle, unstable_NativeText, View, ViewStyle } from 'react-native';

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

  // Enough line height for the tall strokes of slanted letters (see leanRoom for their sides).
  if (st.fontStyle === 'italic') {
    const minLine = Math.ceil((typeof st.fontSize === 'number' ? st.fontSize : 14) * 1.25);
    if (typeof st.lineHeight !== 'number' || st.lineHeight < minLine) st.lineHeight = minLine;
  }
  return st;
}

// Slanted letters lean out of their own box and Android cuts off whatever is past the measured
// text, padding or not (the S of "VS" lost its edge). Hard spaces on both sides make the
// measured text itself wide enough.
const leanRoom = (st: TextStyle, children: React.ReactNode) =>
  st.fontStyle === 'italic' && typeof children === 'string' ? `\u00A0${children}\u00A0` : children;

type GameTextProps = Omit<TextProps, 'style'> & { style?: StyleProp<TextStyle> };

const make = (tone: Tone): React.FC<GameTextProps> => {
  const Comp: React.FC<GameTextProps> = ({ style, children, ...rest }) => {
    const st = resolve(style, tone);
    return (
      // The layout is fixed-size, so the phone's font-size setting must not stretch it.
      <RNText allowFontScaling={false} {...rest} style={st}>
        {leanRoom(st, children)}
      </RNText>
    );
  };
  return Comp;
};

export const GameText = make('title');
export const AppText = make('body');

/** `strokeWidth` is what the old black outline used; it no longer changes the look. */
export const OutlineText: React.FC<GameTextProps & { strokeWidth?: number }> = ({ strokeWidth: _unused, ...props }) => (
  <GameText {...props} />
);


/**
 * Home screen only: the GameText look with a solid dark outline round every letter (the home
 * reference). Drawn as 4 dark copies nudged round the text; layout styles (position, margins,
 * flex, transform) go on a wrapper so the text sits exactly where a plain GameText would.
 */
const LAYOUT_KEYS = [
  'position', 'top', 'left', 'right', 'bottom', 'zIndex', 'elevation',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'alignSelf', 'flex', 'flexGrow', 'flexShrink', 'transform',
] as const;
// (4 corners look the same as 8 directions at this thickness, with half the letters to draw)
const STROKE_DIRS = [[0.82, 0.82], [-0.82, 0.82], [0.82, -0.82], [-0.82, -0.82]];
// The dark copies are plain letters without touches, so they use the phone's text view directly: the
// full Text component does a lot of work each time, and there are hundreds of copies on some pages.
const PlainText = (Platform.OS === 'web' || !unstable_NativeText ? RNText : unstable_NativeText) as typeof RNText;

export const HudStrokeText: React.FC<GameTextProps & { strokeWidth?: number; strokeColor?: string }> = ({
  strokeWidth = 1.5,
  strokeColor = '#1B1410',
  style,
  children,
  ...rest
}) => {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle & Record<string, any>;
  const outer: Record<string, any> = {};
  const inner: Record<string, any> = {};
  for (const k of Object.keys(flat)) {
    if ((LAYOUT_KEYS as readonly string[]).includes(k)) outer[k] = flat[k];
    else inner[k] = flat[k];
  }
  // top / left / right on a wrapper that is not positioned would do nothing: keep them only when absolute
  if (outer.position !== 'absolute') { delete outer.top; delete outer.left; delete outer.right; delete outer.bottom; }
  const w = Math.max(0.8, strokeWidth * 1.15);
  const look = resolve(inner, 'title');
  const text = leanRoom(look, children);
  const { numberOfLines, ellipsizeMode, adjustsFontSizeToFit, minimumFontScale } = rest;
  return (
    <View style={outer as ViewStyle}>
      {STROKE_DIRS.map(([dx, dy], i) => (
        <PlainText
          key={i}
          allowFontScaling={false}
          numberOfLines={numberOfLines}
          ellipsizeMode={ellipsizeMode ?? 'tail'}
          adjustsFontSizeToFit={adjustsFontSizeToFit}
          minimumFontScale={minimumFontScale}
          accessible={false}
          importantForAccessibility="no"
          style={[look, { position: 'absolute', left: dx * w, right: -dx * w, top: dy * w, color: strokeColor }]}
        >
          {text}
        </PlainText>
      ))}
      <RNText allowFontScaling={false} {...rest} style={look}>
        {text}
      </RNText>
    </View>
  );
};
