import { create } from 'zustand';
import { BuilderUpgrade } from '../features/castle/arenaBuilders';
import { RigBuildJob } from '../features/castle/inProgress';
import { DEFAULT_RIG_BOXES, DEFAULT_RIG_CREW_BOXES, RigBoxes, WarRigId } from '../features/castle/warRigsConfig';
import { DEFAULT_PLAYER_CASTLE } from '../game/castleLayouts';
import { CastleCell } from '../types/game';
import { Setter, setter } from './setter';

interface CastleStore {
  /** The castle's blocks; one being built carries its own start and end time. */
  playerCastle: CastleCell[];
  /** Level of the castle's one builder (1-3): each level builds quicker. */
  builderLevel: number;
  /** He is going up a level now, and can't build until it is done. */
  builderUpgrade: BuilderUpgrade | null;
  selectedRig: WarRigId;
  warRigBoxes: RigBoxes;
  /** War Rig boxes being built or upgraded: cell -> start / end time. */
  rigBuild: Record<number, RigBuildJob>;
  /** The deck box each crew seat rides in (War Rig only). */
  rigCrewBoxes: number[];
  setPlayerCastle: Setter<CastleCell[]>;
  setBuilderLevel: Setter<number>;
  setBuilderUpgrade: Setter<BuilderUpgrade | null>;
  setSelectedRig: Setter<WarRigId>;
  setWarRigBoxes: Setter<RigBoxes>;
  setRigBuild: Setter<Record<number, RigBuildJob>>;
  setRigCrewBoxes: Setter<number[]>;
}

/** The castle and the War Rig. */
export const useCastle = create<CastleStore>()((set) => ({
  playerCastle: DEFAULT_PLAYER_CASTLE,
  builderLevel: 1,
  builderUpgrade: null,
  selectedRig: 'castle',
  warRigBoxes: DEFAULT_RIG_BOXES,
  rigBuild: {},
  rigCrewBoxes: DEFAULT_RIG_CREW_BOXES,
  setPlayerCastle: setter(set, 'playerCastle'),
  setBuilderLevel: setter(set, 'builderLevel'),
  setBuilderUpgrade: setter(set, 'builderUpgrade'),
  setSelectedRig: setter(set, 'selectedRig'),
  setWarRigBoxes: setter(set, 'warRigBoxes'),
  setRigBuild: setter(set, 'rigBuild'),
  setRigCrewBoxes: setter(set, 'rigCrewBoxes'),
}));
