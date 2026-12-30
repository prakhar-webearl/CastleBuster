import { HeroChanges, UpgradeChange } from '../features/units/heroTuning';

/** What the server sends (see IRONFORT_BACKEND_API_GUIDE.md in game_api). Dates are ISO text. */

export interface ServerReward {
  coins: number;
  wood: number;
  gems: number;
}

export interface ServerMail {
  id: string;
  title: string;
  body: string;
  category: 'important' | 'event' | 'vote';
  /** null = only a message. */
  reward: ServerReward | null;
  read: boolean;
  /** The server gave the gift. Whether it is in the wallet, only the phone knows (mailStore). */
  claimed: boolean;
  ended: boolean;
  endDate: string;
}

export interface StateAnswer {
  /** `known` false = the server never gave this player one. */
  daily: { known: boolean; readyAt: string; readyInMs: number };
  mails: ServerMail[];
}

export interface GiftAnswer {
  reward: ServerReward;
}

/** (`readyInMs` and not a time: the phone's clock may be wrong) */
export interface DailyAnswer extends GiftAnswer {
  readyAt: string;
  readyInMs: number;
}

export interface ServerPoster {
  id: string;
  title: string;
  image: string;
  startDate: string;
  endDate: string;
}

export interface ServerNotice {
  id: string;
  type: 'info' | 'update' | 'maintenance';
  title: string;
  message: string;
  link: string;
  startDate: string;
  endDate: string;
}

/** The shop and events are in the answer too; the game does not use them yet. */
export interface ServerConfig {
  version: string;
  poster: ServerPoster | null;
  notices: ServerNotice[];
  /** Hero numbers changed on the server (only those); null, or missing in an old answer = the app's own. */
  heroes?: HeroChanges | null;
  heroUpgrade?: UpgradeChange | null;
  dailyReward?: ServerReward;
}

export type ConfigAnswer = ServerConfig | { version: string; unchanged: true };

export interface GuestAnswer {
  playerId: string;
  token: string;
}

/** The player's own choices, as the phone sends them. */
export interface ProfileBody {
  name: string;
  avatar: string | null;
  banner: string;
  heroes: string[];
  badges: string[];
  trophies: number;
}

/** `accountId` is `#name-code`; the code is unique and never changes. */
export interface ProfileAnswer extends ProfileBody {
  accountId: string;
  code: string;
}

/** `savedAt`: when the last backup was made (null = there is none). */
export interface LoginAnswer extends GuestAnswer, ProfileAnswer {
  savedAt: string | null;
}

export interface AccountAnswer {
  registered: boolean;
  email?: string | null;
  /** Email of the connected Google account. */
  google?: string | null;
}

export interface SaveAnswer {
  save: Record<string, unknown>;
  savedAt: string;
  appVersion: string;
}

export interface RankedPlayer {
  rank: number;
  name: string;
  /** Hero of their picture; null = none picked, and one this version does not know is possible. */
  avatar: string | null;
  trophies: number;
}

export interface RankingAnswer {
  /** The best 50, best first. */
  top: RankedPlayer[];
  /** `rank` null = no trophies yet, so not on the board. */
  me: { rank: number | null; trophies: number };
  /** Players on the board. */
  total: number;
}
