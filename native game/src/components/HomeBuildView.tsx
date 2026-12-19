import React, { useEffect, useReducer } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { currentRig, RigBuildJob, rigBuildViews } from '../features/castle/inProgress';
import { RigBoxes } from '../features/castle/warRigsConfig';
import { CastleCell } from '../types/game';
import CastleView from './CastleView';
import WarRigView, { getWarRigFitWidth } from './WarRigView';

/** Redraws once a second while something is being built, and once more when it is done. */
function useBuildClock(endsAt: number): number {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (endsAt <= Date.now()) return;
    const id = setInterval(() => {
      tick();
      if (Date.now() >= endsAt) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [endsAt]);
  return Date.now();
}

/** Home screen tank: pieces being built or upgraded show the builder at work, in their old look. */
export function HomeRig({ boxes, jobs, maxW, maxH, style }: {
  boxes: RigBoxes;
  jobs: Record<number, RigBuildJob>;
  maxW: number;
  maxH: number;
  style?: StyleProp<ViewStyle>;
}) {
  const now = useBuildClock(Math.max(0, ...Object.values(jobs).map((j) => j.end)));
  const shown = currentRig(boxes, jobs, now);
  return <WarRigView boxes={shown} width={Math.round(getWarRigFitWidth(shown, maxW, maxH))} building={rigBuildViews(jobs, now)} style={style} />;
}

/** Home screen castle, the same way. */
export function HomeCastle({ castle, k }: { castle: CastleCell[]; k: number }) {
  const now = useBuildClock(Math.max(0, ...castle.map((c) => c.buildEndsAt ?? 0)));
  return <CastleView castle={castle} k={k} nowMs={now} litWindows />;
}
