import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, View } from 'react-native';
import { AppText as Text } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';

interface SplashScreenProps {
  /** Picture from the server, saved on the phone; null = the game's own. */
  posterUri: string | null;
  onFinish: () => void;
}

const SPLASH_ART = require('../../assets/splash-screen.webp');

export const SplashScreen: React.FC<SplashScreenProps> = ({ posterUri, onFinish }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const progress = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // the poster of this start: it never changes while on screen, and a broken file shows the game's own
  const [poster, setPoster] = useState(posterUri);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: 1850,
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: NATIVE_DRIVER,
      }),
    ]).start(() => {
      onFinishRef.current();
    });
  }, [opacity, progress]);

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.root, { opacity }]}>
      <Image source={SPLASH_ART} style={styles.bgImage} resizeMode="cover" />
      {poster && <Image source={{ uri: poster }} style={styles.bgImage} resizeMode="cover" fadeDuration={0} onError={() => setPoster(null)} />}
      <View style={styles.bg}>
        {/* Top Game Title Emblem (a poster brings its own text) */}
        <View style={styles.titleWrap}>
          {!poster && (
            <>
              <View style={styles.titleBadge}>
                <Text style={styles.titleText}>IRONFORT</Text>
              </View>
              <Text style={styles.taglineText}>ROLLING FORTRESS ARTILLERY</Text>
            </>
          )}
        </View>

        {/* Bottom Loading Bar */}
        <View style={styles.loaderWrap}>
          <Text style={styles.loadingLabel}>LOADING ARSENAL...</Text>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, { width: barWidth }]} />
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

const RAW_STYLES = {
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    backgroundColor: '#0f172a',
  },
  bg: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  titleWrap: {
    alignItems: 'center',
    marginTop: 4,
  },
  titleBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 26,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#f59e0b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  titleText: {
    color: '#fef08a',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 4,
  },
  taglineText: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    marginTop: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 8,
  },
  loaderWrap: {
    width: '52%',
    maxWidth: 380,
    alignItems: 'center',
    marginBottom: 4,
  },
  loadingLabel: {
    color: '#fef08a',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.8,
    marginBottom: 6,
  },
  track: {
    width: '100%',
    height: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#f59e0b',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#f59e0b',
  },
} as const;
