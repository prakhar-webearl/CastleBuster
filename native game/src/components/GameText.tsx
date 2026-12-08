import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';

interface GameTextProps {
  children: React.ReactNode;
  style?: TextStyle | TextStyle[];
  numberOfLines?: number;
}

/**
 * Chunky outlined game display text with crisp dark shadow.
 */
export const GameText: React.FC<GameTextProps> = ({ children, style, numberOfLines }) => (
  <Text style={[styles.base, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);

interface OutlineTextProps {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  /** Outline colour. */
  stroke?: string;
  /** Outline thickness in px (already scaled by the caller). */
  strokeWidth?: number;
  numberOfLines?: number;
}

const BASE_TEXT: TextStyle = {
  color: '#F8FAFC',
  fontWeight: '900',
};

// Plain recursive merge. StyleSheet.flatten on react-native-web can return
// styles it has already compiled, which hides the layout keys we split off.
function mergeStyles(style: StyleProp<TextStyle>): TextStyle {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce<TextStyle>((acc, s) => ({ ...acc, ...mergeStyles(s) }), {});
  return { ...(style as TextStyle) };
}

const OUTLINE_DIRS: [number, number][] = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

/**
 * Arcade-style lettering: a solid outline drawn from eight offset copies plus
 * a hard drop shadow under the fill. React Native has no text stroke, so this
 * is the portable way to get it on Android, iOS and web.
 */
export const OutlineText: React.FC<OutlineTextProps> = ({
  children,
  style,
  stroke = '#0A0A12',
  strokeWidth = 2,
  numberOfLines,
}) => {
  const flat = mergeStyles([BASE_TEXT, style]);
  // Layout props belong to the wrapper; the text copies only get typography.
  const {
    margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical,
    alignSelf, flex, flexShrink, position, top, bottom, left, right, zIndex,
    ...textOnly
  } = flat;
  const outer = {
    margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical,
    alignSelf, flex, flexShrink, position, top, bottom, left, right, zIndex,
  };
  const w = strokeWidth;
  return (
    <View style={outer} pointerEvents="none">
      {/* Outline copies are decoration: hidden from screen readers so the
          label is read once, not nine times. */}
      <View
        style={StyleSheet.absoluteFill}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
      {OUTLINE_DIRS.map(([dx, dy], i) => (
        <Text
          key={i}
          numberOfLines={numberOfLines}
          style={[
            textOnly,
            {
              position: 'absolute',
              left: dx * w,
              right: -dx * w,
              top: dy * w,
              color: stroke,
              textShadowColor: 'transparent',
            },
          ]}
        >
          {children}
        </Text>
      ))}
      </View>
      <Text
        numberOfLines={numberOfLines}
        style={[textOnly, { textShadowColor: stroke, textShadowOffset: { width: 0, height: w * 1.6 }, textShadowRadius: 0.01 }]}
      >
        {children}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    color: '#F8FAFC',
    fontWeight: '900',
    textShadowColor: '#09090B',
    textShadowOffset: { width: 1.5, height: 1.5 },
    textShadowRadius: 2,
  },
});
