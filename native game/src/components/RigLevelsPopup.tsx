import React from 'react';
import { Image, View } from 'react-native';
import { getMadmaxArenaNumber, getMadmaxArenaTheme } from '../features/arenas/arenaRules';
import { PAINTED_ROAD_BGS } from '../features/arenas/paintedBackgrounds';
import { RIG_PART_SPRITES } from '../features/castle/warRigParts';
import {
  getRigLevelArena, getRigLevelNeed, levelRig, RIG_LEVEL_PIECES, RIG_LEVELS, RIG_MATERIAL_LABEL, RIG_MATERIAL_UNLOCK_ARENA, RigBoxes, RigBoxMaterial,
} from '../features/castle/warRigsConfig';
import { useResponsive } from '../utils/responsive';
import LevelsPopup, { LEVEL_PIC_H, LEVEL_PIC_W, LevelCard, LevelNeed } from './LevelsPopup';
import WarRigView, { getWarRigContainWidth } from './WarRigView';

/** Text colour of each block level. */
const MATERIAL_COLOR: Partial<Record<RigBoxMaterial, string>> = { iron: '#E2EAFB', steel: '#7FE3FF', brickwood: '#FFC08A', brick: '#FFA27A', stone: '#FFE3A0' };
const NEED_TAG = { floor2: 'Under 2nd floor', floor3: 'Under 3rd floor', tower: 'Under towers', towerTop: 'Under tower tops', wing: 'Under side wings' } as const;

/** Where the tracks stand in a card's picture (design units), and the size of the background picture. */
const PIC_ROAD = 137;
const BG_K = 0.34;

/** The level's rig on its arena's road. */
function Picture({ boxes, arena }: { boxes: RigBoxes; arena: number }) {
  const { s } = useResponsive();
  const bg = PAINTED_ROAD_BGS[getMadmaxArenaTheme(arena)];
  return (
    <>
      <Image
        source={bg.src}
        style={{ position: 'absolute', width: s(bg.w * BG_K), height: s(bg.h * BG_K), left: -s(150), top: s(PIC_ROAD - bg.rig * BG_K) }}
        resizeMode="stretch"
      />
      <View style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center', bottom: s(LEVEL_PIC_H - PIC_ROAD) }}>
        <WarRigView boxes={boxes} width={getWarRigContainWidth(boxes, s(LEVEL_PIC_W - 8), s(PIC_ROAD - 5))} />
      </View>
    </>
  );
}

const row = (m: RigBoxMaterial, tag: string): LevelNeed => ({
  key: `${m}_${tag}`, img: RIG_PART_SPRITES[`box_${m}_A`], name: RIG_MATERIAL_LABEL[m], tag, color: MATERIAL_COLOR[m],
});

const CARDS: LevelCard[] = RIG_LEVEL_PIECES.map((pieces, i) => {
  const n = i + 1;
  const arena = getRigLevelArena(n);
  const nextArena = n < RIG_LEVEL_PIECES.length ? getRigLevelArena(n + 1) : Infinity;
  const need = getRigLevelNeed(n);
  return {
    picture: <Picture boxes={levelRig(n)} arena={arena} />,
    count: `${pieces} pieces`,
    arena: `Arena ${getMadmaxArenaNumber(arena)}`,
    needTitle: n === 1 ? 'Your first rig' : need ? 'Upgrade first' : 'No upgrade needed',
    needs: [
      n === 1 ? row('wood', 'Free') : need ? row(need.material, NEED_TAG[need.what]) : row('wood', 'Just build it'),
      // the block levels that open while the rig is at this level
      ...RIG_LEVELS.filter((m) => m !== 'wood' && RIG_MATERIAL_UNLOCK_ARENA[m] >= arena && RIG_MATERIAL_UNLOCK_ARENA[m] < nextArena)
        .map((m) => row(m, `Opens at ${getMadmaxArenaNumber(RIG_MATERIAL_UNLOCK_ARENA[m])}`)),
    ],
  };
});

/** The War Rig's 8 levels (Mad Max). */
export default function RigLevelsPopup({ level, onClose }: { level: number; onClose: () => void }) {
  return <LevelsPopup title="War Rig levels" cards={CARDS} level={level} stacked onClose={onClose} />;
}
