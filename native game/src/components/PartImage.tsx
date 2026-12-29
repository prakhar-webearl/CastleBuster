import React, { useEffect, useRef, useState } from 'react';
import { Image, ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { usePicture } from './LoadGate';

/**
 * A piece's picture. When the piece changes its look (upgraded, or its floor got wider) the old
 * picture stays until the new one is really there, and a picture that fails to load is asked for
 * again: a block that stands is never left invisible. The old picture is drawn at the piece's
 * place of now: the page may have been sized anew since it loaded, and at its old place it hung
 * in the air beside the castle.
 */
export default function PartImage({ source, style }: { source?: ImageSourcePropType; style: StyleProp<ViewStyle> }) {
  const [shown, setShown] = useState<ImageSourcePropType | null>(null);
  const loaded = usePicture();
  const [tries, setTries] = useState(0);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(retry.current), []);
  if (!source) return null;
  const old = shown && shown !== source ? shown : null;
  return (
    <>
      {old && <Image key={`p${String(old)}`} source={old} style={style as any} resizeMode="stretch" pointerEvents="none" fadeDuration={0} />}
      <Image
        // a view of its own for every picture (and every try), never one that has to swap it
        key={`p${String(source)}${tries ? `_${tries}` : ''}`}
        source={source}
        style={style as any}
        resizeMode="stretch"
        pointerEvents="none"
        fadeDuration={0}
        onLoad={() => {
          setShown(source);
          loaded();
        }}
        onError={() => {
          clearTimeout(retry.current);
          if (tries >= 10) return;
          retry.current = setTimeout(() => setTries((n) => n + 1), Math.min(4000, 300 * (tries + 1)));
        }}
      />
    </>
  );
}
