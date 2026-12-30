import React, { useCallback, useEffect, useRef } from 'react';
import { getGameSettings } from '../utils/gameSettings';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { ENGINE_HTML } from '../game/engineHtml';
import { ARENA_BACKGROUND_URIS } from '../game/arenaBackgrounds';
import { PAINTED_BG_URIS } from '../features/arenas/roadJungleBg';
import { AMMO_CONFIGS, ARENA_PRESETS } from '../game/castleLayouts';
import { battlePlans } from '../features/castle/castlePlan';
import { toBlockCastle } from '../features/castle/castleRules';
import castleConfig from '../features/castle/castleConfig.json';
import unitsConfig from '../features/units/unitsConfig.json';
import { buildCrewFromEquipped, getHeroWorld, type OwnedUnit } from '../features/units/unitsRules';
import {
  DEFAULT_RIG_BOXES,
  getEngineRigKey,
  getEnemyEngineRigKey,
  getEnemyRigBoxes,
  getRigCrewCoords,
  getRigHpMult,
  normalizeRigCrewBoxes,
} from '../features/castle/warRigsConfig';
import { DEFAULT_PLAYER_CASTLE } from '../game/castleLayouts';
import { playSfx, prepareSfx, stopEngineLoop } from '../audio/sfx';
import { buzzForBattle } from '../utils/haptics';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import type { AmmoType, ArenaPreset, CastleCell } from '../types/game';

const NativeWebView = WebView as unknown as React.ComponentType<any>;

/** Where the tried Mad Max hero stands: the start War Rig's first seat. */
const RIG_SEATS = getRigCrewCoords(normalizeRigCrewBoxes(null as any, DEFAULT_RIG_BOXES), DEFAULT_RIG_BOXES);
const TRY_AGAIN_MS = 900;
/** Mad Max: the enemy tank carries Mad Max heroes (a castle hero never rides a rig). */
const TRY_RIG_ARENA = 29;
const ENEMY_RIG_BOXES = getEnemyRigBoxes(TRY_RIG_ARENA);
const ENEMY_RIG_SEATS = getRigCrewCoords(normalizeRigCrewBoxes(null as any, ENEMY_RIG_BOXES), ENEMY_RIG_BOXES);
const MAD_MAX_IDS = (Object.keys(unitsConfig.units) as AmmoType[]).filter((id) => getHeroWorld(id) === 'madmax');
function madMaxEnemyCrew(heroId: AmmoType) {
  const ids = MAD_MAX_IDS.filter((id) => id !== heroId).slice(0, 2);
  return buildCrewFromEquipped([], ids, ENEMY_RIG_SEATS).map((u, i) => ({ ...u, id: `e_${u.ammo}_${i}` }));
}

interface HeroTryModalProps {
  visible: boolean;
  heroId: AmmoType | null;
  heroName: string;
  ownedUnits: OwnedUnit[];
  arenaTheme: ArenaPreset['theme'];
  onClose: () => void;
}

/**
 * TRY: one throw with this hero, in a window. Only this hero is on your side, in its own world
 * (a castle hero in the castle, a Mad Max hero on the War Rig). After the throw has played out
 * it starts again from the beginning: it is a demo, not a match.
 */
export const HeroTryModal: React.FC<HeroTryModalProps> = ({ visible, heroId, heroName, ownedUnits, arenaTheme, onClose }) => {
  const { s, fs } = useResponsive();
  const styles = React.useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback((msg: object) => {
    const data = JSON.stringify(msg);
    if (Platform.OS === 'web') iframeRef.current?.contentWindow?.postMessage(data, '*');
    else webViewRef.current?.postMessage(data);
  }, []);

  const startPractice = useCallback(() => {
    if (!heroId) return;
    const madMax = getHeroWorld(heroId) === 'madmax';
    const baseTheme = arenaTheme.replace('madmax_', '');
    const base = ARENA_PRESETS.find((a) => a.theme === (baseTheme === 'desert' ? 'jungle' : baseTheme)) ?? ARENA_PRESETS[0];
    // the hero's own world sets the scene: castle arena or Mad Max road
    const theme = (madMax ? (arenaTheme.startsWith('madmax_') ? arenaTheme : `madmax_${baseTheme === 'desert' ? 'jungle' : baseTheme}`) : baseTheme) as ArenaPreset['theme'];
    const crew = buildCrewFromEquipped(ownedUnits, [heroId], madMax ? RIG_SEATS : undefined);
    const enemyCastle = toBlockCastle(base.enemyCastle);
    send({
      type: 'INIT_MATCH',
      performanceMode: getGameSettings().performance,
      practice: true,
      practiceHero: heroId,
      arena: { ...base, theme, enemyCastle, enemyName: 'Practice', ...(madMax ? { enemyCrew: madMaxEnemyCrew(heroId) } : null) },
      arenaBgUri: PAINTED_BG_URIS[theme] ?? ARENA_BACKGROUND_URIS[theme] ?? ARENA_BACKGROUND_URIS[arenaTheme],
      playerCastle: DEFAULT_PLAYER_CASTLE as CastleCell[],
      castlePlans: battlePlans(DEFAULT_PLAYER_CASTLE, enemyCastle),
      playerCrew: crew,
      playerRig: madMax ? getEngineRigKey('war_rig', DEFAULT_RIG_BOXES) : 'castle',
      enemyRig: madMax ? getEnemyEngineRigKey(TRY_RIG_ARENA) : 'castle',
      playerRigHpMult: madMax ? getRigHpMult(DEFAULT_RIG_BOXES) : 1,
      ammoConfigs: AMMO_CONFIGS,
      blockStats: castleConfig.tierStats,
      collapseDamagePct: castleConfig.collapseDamagePct,
      speedMultiplier: 1,
    });
  }, [heroId, ownedUnits, arenaTheme, send]);

  const onEngineMessage = useCallback(
    (raw: string) => {
      let msg: any;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      buzzForBattle(msg);
      if (msg.type === 'SFX') playSfx(msg.name);
      else if (msg.type === 'SFX_PREPARE') prepareSfx(msg.names);
      else if (msg.type === 'PRACTICE_DONE') {
        // a moment to see what the throw did (the camera stays on it), then the try starts over
        // and only then the camera comes in on your hero
        if (resetTimer.current) clearTimeout(resetTimer.current);
        resetTimer.current = setTimeout(startPractice, TRY_AGAIN_MS);
      }
    },
    [startPractice]
  );

  // Web: the practice iframe talks through window messages (only its own are taken).
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onMsg = (e: MessageEvent) => {
      if (e.source === iframeRef.current?.contentWindow && typeof e.data === 'string') onEngineMessage(e.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [visible, onEngineMessage]);

  useEffect(() => {
    if (visible) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    stopEngineLoop();
  }, [visible]);

  const close = () => {
    send({ type: 'DISPOSE_MATCH' });
    if (resetTimer.current) clearTimeout(resetTimer.current);
    stopEngineLoop();
    onClose();
  };

  return (
    <Modal visible={visible && !!heroId} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.wrap}>
          {/* title tab */}
          <View style={styles.tab}>
            <OutlineText style={styles.tabText} strokeWidth={s(1.8)} numberOfLines={1}>{`Try ${heroName}`}</OutlineText>
          </View>
          {/* the slanted frame is only behind the game window, which itself stays straight */}
          <LinearGradient colors={['rgba(36, 46, 86, 0.96)', 'rgba(22, 28, 58, 0.97)']} style={styles.card} />
          <View style={styles.stage}>
            {visible && heroId ? (
              Platform.OS === 'web' ? (
                <iframe
                  ref={iframeRef}
                  srcDoc={ENGINE_HTML}
                  onLoad={startPractice}
                  style={{ width: '100%', height: '100%', border: 'none' }}
                  title="Try hero"
                />
              ) : (
                <NativeWebView
                  ref={webViewRef}
                  source={{ html: ENGINE_HTML, baseUrl: '' }}
                  style={styles.webview}
                  originWhitelist={['*']}
                  javaScriptEnabled
                  domStorageEnabled
                  scrollEnabled={false}
                  bounces={false}
                  overScrollMode="never"
                  androidLayerType="hardware"
                  onLoadEnd={startPractice}
                  onMessage={(e: any) => onEngineMessage(e.nativeEvent.data)}
                />
              )
            ) : null}
          </View>
          <OutlineText style={styles.hint} strokeWidth={s(1.1)} numberOfLines={1}>Drag back to aim, let go to throw</OutlineText>
          <TouchableOpacity style={styles.close} sound="back" onPress={close} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close">
            <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// frame, tab and close button: as in the Upgrade popup (HeroUpgradePopup) and LevelsPopup
const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  wrap: { width: '86%', height: '95%', paddingTop: 46, paddingHorizontal: 24, paddingBottom: 7, alignItems: 'center' },
  tab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 160, height: 36, paddingHorizontal: 22,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  card: {
    position: 'absolute', top: 34, left: 0, right: 0, bottom: 0,
    borderRadius: 12, borderWidth: 2.5, borderColor: '#080B14', transform: [{ skewX: '-5deg' }],
  },
  stage: {
    flex: 1, width: '100%', borderRadius: 10, overflow: 'hidden',
    borderWidth: 2, borderColor: '#4A5FA8', backgroundColor: '#0E1626',
  },
  webview: { flex: 1, backgroundColor: 'transparent' },
  hint: { color: '#D5E6EE', fontSize: 11.5, marginTop: 5 },
  close: {
    position: 'absolute', top: 12, right: -20, width: 38, height: 38, borderRadius: 8, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#060810', borderTopColor: '#4A5678',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
});

export default HeroTryModal;
