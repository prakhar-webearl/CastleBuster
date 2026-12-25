import React, { useEffect, useRef, useState } from 'react';
import { Image, ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';

/**
 * A piece's picture. When the piece changes its look (upgraded, or its floor got wider) the old
 * picture stays until the new one is really there, and a picture that fails to load is asked for
 * again: a block that stands is never left invisible.
 */
export default function PartImage({ source, style }: { source?: ImageSourcePropType; style: StyleProp<ViewStyle> }) {
  const [shown, setShown] = useState<{ source: ImageSourcePropType; style: StyleProp<ViewStyle> } | null>(null);
  const [tries, setTries] = useState(0);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(retry.current), []);
  if (!source) return null;
  const old = shown && shown.source !== source ? shown : null;
  return (
    <>
      {old && <Image key={`p${String(old.source)}`} source={old.source} style={old.style as any} resizeMode="stretch" pointerEvents="none" fadeDuration={0} />}
      <Image
        // a view of its own for every picture (and every try), never one that has to swap it
        key={`p${String(source)}${tries ? `_${tries}` : ''}`}
        source={source}
        style={style as any}
        resizeMode="stretch"
        pointerEvents="none"
        fadeDuration={0}
        onLoad={() => setShown({ source, style })}
        onError={() => {
          clearTimeout(retry.current);
          if (tries >= 10) return;
          retry.current = setTimeout(() => setTries((n) => n + 1), Math.min(4000, 300 * (tries + 1)));
        }}
      />
    </>
  );
}
