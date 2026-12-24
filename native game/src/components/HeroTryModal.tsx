import React, { useCallback, useEffect, useRef } from 'react';
import { getGameSettings } from '../utils/gameSettings';
import { Modal, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { TouchableOpacity } from './SoundTouchable';
import { GameText } from './GameText';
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
const TRY_AGAIN_MS = 1400;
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
        // a moment to see what the throw did, then the try starts over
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
        <View style={styles.card}>
          <View style={styles.header}>
            <GameText style={styles.title} numberOfLines={1}>{`TRY  •  ${heroName.toUpperCase()}`}</GameText>
            <GameText style={styles.hint} numberOfLines={1}>Drag back to aim, let go to throw</GameText>
          </View>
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
          <TouchableOpacity style={styles.closeBtn} onPress={close} activeOpacity={0.85}>
            <GameText style={styles.closeText}>✕</GameText>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const RAW_STYLES = {
  backdrop: { flex: 1, backgroundColor: 'rgba(6, 10, 20, 0.78)', alignItems: 'center' as const, justifyContent: 'center' as const },
  card: {
    width: '88%' as const,
    height: '88%' as const,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#38BDF8',
    backgroundColor: '#14203A',
    overflow: 'hidden' as const,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingLeft: 14,
    paddingRight: 54,
    paddingVertical: 6,
    backgroundColor: '#1E3A66',
  },
  title: { color: '#FFFFFF', fontSize: 15, letterSpacing: 0.8, flexShrink: 1 },
  hint: { color: '#BAE6FD', fontSize: 10, marginLeft: 10 },
  stage: { flex: 1, backgroundColor: '#0E1626' },
  webview: { flex: 1, backgroundColor: 'transparent' },
  closeBtn: {
    position: 'absolute' as const,
    top: 4,
    right: 6,
    width: 38,
    height: 30,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FCA5A5',
    backgroundColor: '#DC2626',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  closeText: { color: '#FFFFFF', fontSize: 15 },
};

export default HeroTryModal;
