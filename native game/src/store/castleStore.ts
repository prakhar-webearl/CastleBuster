import { create } from 'zustand';
import { RigBuildJob } from '../features/castle/inProgress';
import { DEFAULT_RIG_BOXES, DEFAULT_RIG_CREW_BOXES, RigBoxes, WarRigId } from '../features/castle/warRigsConfig';
import { DEFAULT_PLAYER_CASTLE } from '../game/castleLayouts';
import { CastleCell } from '../types/game';
import { Setter, setter } from './setter';

interface CastleStore {
  /** The castle's blocks; one being built carries its own start and end time. */
  playerCastle: CastleCell[];
  /** Castle builders hired (the first is free): that many blocks are built at once. */
  arenaBuilders: number;
  selectedRig: WarRigId;
  warRigBoxes: RigBoxes;
  /** War Rig boxes being built or upgraded: cell -> start / end time. */
  rigBuild: Record<number, RigBuildJob>;
  /** The deck box each crew seat rides in (War Rig only). */
  rigCrewBoxes: number[];
  setPlayerCastle: Setter<CastleCell[]>;
  setArenaBuilders: Setter<number>;
  setSelectedRig: Setter<WarRigId>;
  setWarRigBoxes: Setter<RigBoxes>;
  setRigBuild: Setter<Record<number, RigBuildJob>>;
  setRigCrewBoxes: Setter<number[]>;
}

/** The castle and the War Rig. */
export const useCastle = create<CastleStore>()((set) => ({
  playerCastle: DEFAULT_PLAYER_CASTLE,
  arenaBuilders: 1,
  selectedRig: 'castle',
  warRigBoxes: DEFAULT_RIG_BOXES,
  rigBuild: {},
  rigCrewBoxes: DEFAULT_RIG_CREW_BOXES,
  setPlayerCastle: setter(set, 'playerCastle'),
  setArenaBuilders: setter(set, 'arenaBuilders'),
  setSelectedRig: setter(set, 'selectedRig'),
  setWarRigBoxes: setter(set, 'warRigBoxes'),
  setRigBuild: setter(set, 'rigBuild'),
  setRigCrewBoxes: setter(set, 'rigCrewBoxes'),
}));
