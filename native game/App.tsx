import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { BattleHUD } from './src/components/BattleHUD';
import { CastleBuilder } from './src/components/CastleBuilder';
import { MainMenu } from './src/components/MainMenu';
import { MatchResultModal } from './src/components/MatchResultModal';
import {
  AMMO_CONFIGS,
  ARENA_PRESETS,
  DEFAULT_PLAYER_CASTLE,
  DEFAULT_PLAYER_CREW,
} from './src/game/castleLayouts';
import { ENGINE_HTML } from './src/game/engineHtml';
import {
  AmmoType,
  ArenaPreset,
  BattleState,
  CastleCell,
  GamePhase,
  GadgetType,
  RNToWebMessage,
  WebToRNMessage,
} from './src/types/game';

const NativeWebView = WebView as unknown as React.ComponentType<any>;

const INITIAL_BATTLE_STATE: BattleState = {
  turn: 'player',
  round: 1,
  maxRounds: 24,
  turnSecondsLeft: 28,
  isResolvingShot: false,
  playerHpPercent: 100,
  enemyHpPercent: 100,
  playerShieldActive: false,
  enemyShieldActive: false,
  shieldCharges: 1,
  hullCannonCharges: 1,
  blocksDestroyed: 0,
  selectedAmmo: 'iron_ball',
  ammoCounts: {
    iron_ball: AMMO_CONFIGS.iron_ball.count,
    goblin_bomber: AMMO_CONFIGS.goblin_bomber.count,
    archer: AMMO_CONFIGS.archer.count,
    wizard: AMMO_CONFIGS.wizard.count,
  },
  aimAngleDeg: 26,
  aimPowerPct: 72,
  isAiming: false,
  fps: 60,
  winner: null,
};

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [trophies, setTrophies] = useState<number>(1300);
  const [coins, setCoins] = useState<number>(1200);
  const [wood, setWood] = useState<number>(450);
  const [playerCastle, setPlayerCastle] = useState<CastleCell[]>(DEFAULT_PLAYER_CASTLE);
  const [selectedArena, setSelectedArena] = useState<ArenaPreset>(ARENA_PRESETS[0]);
  const [battleState, setBattleState] = useState<BattleState>(INITIAL_BATTLE_STATE);
  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [debugError, setDebugError] = useState<string | null>(null);

  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const rewardAppliedRef = useRef<boolean>(false);

  const sendToEngine = useCallback((msg: RNToWebMessage) => {
    const serialized = JSON.stringify(msg);
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(serialized, '*');
    } else {
      webViewRef.current?.postMessage(serialized);
    }
  }, []);

  const startMatch = useCallback(
    (arena: ArenaPreset) => {
      console.log('[App] startMatch:', arena.id, 'engineReady:', engineReady);
      setDebugError(null);
      rewardAppliedRef.current = false;
      setBattleState({
        ...INITIAL_BATTLE_STATE,
        ammoCounts: {
          iron_ball: AMMO_CONFIGS.iron_ball.count,
          goblin_bomber: AMMO_CONFIGS.goblin_bomber.count,
          archer: AMMO_CONFIGS.archer.count,
          wizard: AMMO_CONFIGS.wizard.count,
        },
      });
      setPhase('playing');
      if (engineReady) {
        sendToEngine({
          type: 'INIT_MATCH',
          arena,
          playerCastle,
          playerCrew: DEFAULT_PLAYER_CREW,
          ammoConfigs: AMMO_CONFIGS,
        });
      }
    },
    [engineReady, playerCastle, sendToEngine]
  );

  useEffect(() => {
    if (engineReady && phase === 'playing') {
      sendToEngine({
        type: 'INIT_MATCH',
        arena: selectedArena,
        playerCastle,
        playerCrew: DEFAULT_PLAYER_CREW,
        ammoConfigs: AMMO_CONFIGS,
      });
    }
  }, [engineReady, phase, playerCastle, selectedArena, sendToEngine]);

  const handleEngineMessage = useCallback(
    (rawData: string) => {
      let msg: WebToRNMessage;
      try {
        msg = JSON.parse(rawData) as WebToRNMessage;
      } catch {
        return;
      }

      if (msg.type === 'ENGINE_READY') {
        setEngineReady(true);
      } else if (msg.type === 'FPS_UPDATE') {
        setBattleState((prev) => ({ ...prev, fps: msg.fps }));
      } else if (msg.type === 'AIM_UPDATE') {
        setBattleState((prev) => ({
          ...prev,
          aimAngleDeg: msg.angleDeg,
          aimPowerPct: msg.powerPct,
          isAiming: msg.isAiming,
        }));
      } else if (msg.type === 'CREW_SELECTED') {
        setBattleState((prev) => ({
          ...prev,
          selectedAmmo: msg.ammo,
        }));
      } else if (msg.type === 'SHOT_FIRED') {
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
        if (msg.owner === 'player') {
          setBattleState((prev) => {
            const nextCount =
              msg.ammo === 'iron_ball'
                ? prev.ammoCounts.iron_ball
                : Math.max(0, prev.ammoCounts[msg.ammo] - 1);
            const nextCounts = { ...prev.ammoCounts, [msg.ammo]: nextCount };
            const nextSelected: AmmoType = nextCount <= 0 ? 'iron_ball' : prev.selectedAmmo;
            if (nextSelected !== prev.selectedAmmo) {
              sendToEngine({ type: 'SELECT_AMMO', ammo: nextSelected });
            }
            return {
              ...prev,
              ammoCounts: nextCounts,
              selectedAmmo: nextSelected,
            };
          });
        }
      } else if (msg.type === 'GADGET_USED') {
        if (msg.owner === 'player') {
          setBattleState((prev) => ({
            ...prev,
            shieldCharges: msg.gadget === 'shield' ? 0 : prev.shieldCharges,
            hullCannonCharges: msg.gadget === 'hull_cannon' ? 0 : prev.hullCannonCharges,
          }));
        }
      } else if (msg.type === 'IMPACT') {
        if (Platform.OS !== 'web' && (msg.intensity > 0.35 || msg.destroyedCount > 0)) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        }
      } else if (msg.type === 'STATE_SYNC') {
        setBattleState((prev) => ({
          ...prev,
          playerHpPercent: msg.playerHpPercent,
          enemyHpPercent: msg.enemyHpPercent,
          playerShieldActive: msg.playerShieldActive,
          enemyShieldActive: msg.enemyShieldActive,
          blocksDestroyed: msg.blocksDestroyed,
          turn: msg.turn,
          round: msg.round,
          turnSecondsLeft: msg.turnSecondsLeft,
          isResolvingShot: msg.isResolvingShot,
          winner: msg.winner,
        }));

        if (msg.winner && !rewardAppliedRef.current) {
          rewardAppliedRef.current = true;
          if (msg.winner === 'player') {
            setTrophies((t) => t + selectedArena.trophyReward);
            setCoins((c) => c + selectedArena.coinReward);
            setWood((w) => w + selectedArena.woodReward);
          } else {
            setTrophies((t) => Math.max(0, t - 10));
          }
          setPhase('gameover');
        }
      }
    },
    [selectedArena, sendToEngine]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string') handleEngineMessage(e.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handleEngineMessage]);

  const handleSelectAmmo = useCallback(
    (ammo: AmmoType) => {
      setBattleState((prev) => ({ ...prev, selectedAmmo: ammo }));
      sendToEngine({ type: 'SELECT_AMMO', ammo });
    },
    [sendToEngine]
  );

  const handleActivateGadget = useCallback(
    (gadget: GadgetType) => {
      sendToEngine({ type: 'ACTIVATE_GADGET', gadget });
    },
    [sendToEngine]
  );

  const handleUpgradeCell = useCallback(
    (col: number, row: number) => {
      setPlayerCastle((prev) => {
        const existing = prev.find((c) => c.col === col && c.row === row);
        if (!existing) {
          if (wood < 100) return prev;
          setWood((w) => w - 100);
          return [...prev, { col, row, material: row === 2 ? 'roof' : 'wood' }];
        }
        if (existing.material === 'wood' && wood >= 100) {
          setWood((w) => w - 100);
          return prev.map((c) =>
            c.col === col && c.row === row ? { ...c, material: 'stone', hasWindow: true } : c
          );
        }
        if (existing.material === 'stone' && wood >= 250) {
          setWood((w) => w - 250);
          return prev.map((c) =>
            c.col === col && c.row === row ? { ...c, material: 'reinforced', hasWindow: false } : c
          );
        }
        return prev;
      });
    },
    [wood]
  );

  const handleQuitToMenu = useCallback(() => {
    sendToEngine({ type: 'DISPOSE_MATCH' });
    setEngineReady(false);
    setPhase('menu');
  }, [sendToEngine]);

  if (phase === 'menu') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <MainMenu
          trophies={trophies}
          coins={coins}
          wood={wood}
          selectedArenaId={selectedArena.id}
          onSelectArena={setSelectedArena}
          onOpenBuilder={() => setPhase('builder')}
          onStartBattle={() => startMatch(selectedArena)}
        />
      </View>
    );
  }

  if (phase === 'builder') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <CastleBuilder
          coins={coins}
          wood={wood}
          castle={playerCastle}
          onUpgradeCell={handleUpgradeCell}
          onBack={() => setPhase('menu')}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden />
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={ENGINE_HTML}
          style={{ width: '100%', height: '100%', border: 'none' }}
          title="Castle Busters"
        />
      ) : (
        <NativeWebView
          ref={webViewRef}
          source={{ html: ENGINE_HTML, baseUrl: '' }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          onLoadStart={() => console.log('[WebView] onLoadStart')}
          onLoadEnd={() => {
            console.log('[WebView] onLoadEnd -> sending INIT_MATCH');
            setEngineReady(true);
            sendToEngine({
              type: 'INIT_MATCH',
              arena: selectedArena,
              playerCastle,
              playerCrew: DEFAULT_PLAYER_CREW,
              ammoConfigs: AMMO_CONFIGS,
            });
          }}
          onError={(syntheticEvent: any) => {
            const msg = syntheticEvent?.nativeEvent?.description || 'WebView load error';
            console.error('[WebView] onError:', msg);
            setDebugError(msg);
          }}
          onMessage={(event: WebViewMessageEvent) => handleEngineMessage(event.nativeEvent.data)}
        />
      )}

      <BattleHUD
        state={battleState}
        playerTrophies={trophies}
        enemyName={selectedArena.enemyName}
        enemyTrophies={selectedArena.enemyTrophies}
        onSelectAmmo={handleSelectAmmo}
        onActivateGadget={handleActivateGadget}
        onMoveBoat={(dir) => sendToEngine({ type: 'MOVE_BOAT', dir })}
        onToggleZoom={() => sendToEngine({ type: 'TOGGLE_ZOOM' })}
        onQuit={handleQuitToMenu}
      />

      {phase === 'gameover' && battleState.winner && (
        <MatchResultModal
          winner={battleState.winner}
          trophyReward={selectedArena.trophyReward}
          blocksDestroyed={battleState.blocksDestroyed}
          turns={battleState.round}
          onRematch={() => startMatch(selectedArena)}
          onMenu={handleQuitToMenu}
        />
      )}
      {debugError && (
        <View style={{ position: 'absolute', bottom: 20, left: 20, right: 20, backgroundColor: '#991b1b', padding: 12, borderRadius: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Error: {debugError}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
