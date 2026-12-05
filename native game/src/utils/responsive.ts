import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';

// Reference landscape phone dimensions (844 x 390)
const BASE_W = 844;
const BASE_H = 390;

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isTablet: boolean;
  isSmallPhone: boolean;
  scale: number;
  /** Scale layout dimensions (widths, heights, paddings, gaps, radii) */
  s: (size: number) => number;
  /** Scale font sizes smoothly across phones and tablets */
  fs: (size: number) => number;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const shortSide = Math.min(width, height);
    const longSide = Math.max(width, height);
    const isTablet = shortSide >= 600;
    const isSmallPhone = shortSide < 375;

    const rawScale = Math.min(longSide / BASE_W, shortSide / BASE_H);
    const scale = Math.max(0.72, Math.min(1.55, rawScale));
    const fontScale = 1 + (scale - 1) * 0.82;

    return {
      width,
      height,
      isTablet,
      isSmallPhone,
      scale,
      s: (size: number) => Math.round(size * scale),
      fs: (size: number) => Math.round(size * fontScale),
    };
  }, [width, height]);
}

const DIM_KEYS = new Set([
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
  'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight',
  'margin', 'marginHorizontal', 'marginVertical', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'gap', 'rowGap', 'columnGap',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius',
  'top', 'bottom', 'left', 'right',
]);

export function scaleStyleSheet<T extends Record<string, any>>(
  raw: T,
  s: (n: number) => number,
  fs: (n: number) => number
): T {
  const out: Record<string, any> = {};
  for (const [k, styleObj] of Object.entries(raw)) {
    if (!styleObj || typeof styleObj !== 'object') {
      out[k] = styleObj;
      continue;
    }
    const next: Record<string, any> = {};
    for (const [prop, val] of Object.entries(styleObj as Record<string, any>)) {
      if (typeof val === 'number' && val !== 0) {
        if (prop === 'fontSize' || prop === 'lineHeight') {
          next[prop] = fs(val);
        } else if (DIM_KEYS.has(prop)) {
          next[prop] = val < 0 ? -s(-val) : s(val);
        } else {
          next[prop] = val;
        }
      } else {
        next[prop] = val;
      }
    }
    out[k] = next;
  }
  return StyleSheet.create(out as T);
}
