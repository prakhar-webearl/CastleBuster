import React from 'react';
import { Image, View } from 'react-native';
import { getCastleArenaTheme } from '../features/arenas/arenaRules';
import { paintedBgFor } from '../features/arenas/paintedBackgrounds';
import { CASTLE_LEVEL_BLOCKS, CASTLE_LEVEL_NEEDS, CASTLE_MATERIALS, CASTLE_MATERIAL_LABEL, getCastleLevelArena, getLevelNeeds, getPlaceLevel, levelCastle } from '../features/castle/castleRules';
import { BlockMaterial, CastleCell } from '../types/game';
import { useResponsive } from '../utils/responsive';
import CastleView, { CASTLE_ART, getCastleTop, getPartArt } from './CastleView';
import LevelsPopup, { LEVEL_PIC_H, LevelCard } from './LevelsPopup';

/** Every level's castle as it stands when that level is complete: older blocks upgraded, the new ones still Wood. */
const LEVEL_CASTLES = CASTLE_LEVEL_BLOCKS.map((_, i) => levelCastle(i + 1).map((c) => ({
  ...c, material: CASTLE_MATERIALS[(CASTLE_LEVEL_NEEDS[i][getPlaceLevel(c) - 1] ?? 1) - 1],
})));
const materialByLabel = (label: string): BlockMaterial => CASTLE_MATERIALS.find((m) => CASTLE_MATERIAL_LABEL[m] === label) ?? 'wood';
/** Text colour of each block material. */
const MATERIAL_COLOR: Record<string, string> = { Iron: '#E2EAFB', Steel: '#7FE3FF', Brick: '#FFA27A', Stone: '#FFE3A0' };

/** Waterline in a card's picture (design units), and in the background picture. */
const PIC_WATER = 128;
const BG = { w: 1457, h: 672, water: 440, k: 0.34 };

/** The level's castle floating in its arena's lake. */
function Picture({ castle, arena }: { castle: CastleCell[]; arena: number }) {
  const { s } = useResponsive();
  // as wide as the card, or as tall as its sky
  const k = Math.min(s(116) / CASTLE_ART.hullW, s(PIC_WATER - 5) / (CASTLE_ART.water - getCastleTop(castle)));
  return (
    <>
      <Image
        source={paintedBgFor(getCastleArenaTheme(arena))}
        style={{ position: 'absolute', width: s(BG.w * BG.k), height: s(BG.h * BG.k), left: -s(150), top: s(PIC_WATER - BG.water * BG.k) }}
        resizeMode="stretch"
      />
      <View style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center', bottom: s(LEVEL_PIC_H - PIC_WATER) - (CASTLE_ART.bottom - CASTLE_ART.water) * k }}>
        <CastleView castle={castle} k={k} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: s(PIC_WATER), bottom: 0, backgroundColor: 'rgba(20,90,130,0.55)' }} />
    </>
  );
}

const CARDS: LevelCard[] = LEVEL_CASTLES.map((castle, i) => {
  const n = i + 1;
  const arena = getCastleLevelArena(n);
  const needs = n === 1 ? [{ levels: '', material: 'Wood' }] : getLevelNeeds(n);
  return {
    picture: <Picture castle={castle} arena={arena} />,
    count: `${CASTLE_LEVEL_BLOCKS[i]} blocks`,
    arena: `Arena ${arena}`,
    needTitle: n === 1 ? 'Your first castle' : 'Upgrade first',
    needs: needs.map((q) => ({
      key: q.levels, img: getPartArt(materialByLabel(q.material), '12'), name: q.material,
      tag: n === 1 ? 'Free' : `Lv ${q.levels}`, color: MATERIAL_COLOR[q.material],
    })),
  };
});

/** The castle's 7 levels. */
export default function CastleLevelsPopup({ level, onClose }: { level: number; onClose: () => void }) {
  return <LevelsPopup title="Castle levels" cards={CARDS} level={level} onClose={onClose} />;
}
