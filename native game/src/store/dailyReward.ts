import { uuid } from 'expo';
import { apiLog } from '../api/apiLog';
import { ApiError } from '../api/client';
import { claimDailyReward } from '../api/mailApi';
import { StateAnswer } from '../api/types';
import { APP_VERSION, useConfig } from './configStore';
import { useQuests } from './questStore';
import { useWallet, Wallet } from './walletStore';

export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
/** Until the server says something else. */
const DAILY_REWARD: Wallet = { coins: 150, wood: 75, gems: 2 };
/** The player waits for the server no longer than this, then the phone gives the reward itself. */
const WAIT_MS = 6000;
/** Smaller differences between the phone's and the server's time are left alone. */
const SAME_MS = 60 * 1000;

/** A daily reward the server may not know about yet (in the save). */
export interface DailyClaim {
  /** The phone's own id for this one reward: the server counts the same id only once. */
  id: string;
  /** When the phone gave it itself; 0 = asked for, but no answer came yet. */
  paidAt: number;
}

export function readDailyClaim(saved: unknown): DailyClaim | null {
  const c = saved as Partial<DailyClaim> | null | undefined;
  return typeof c?.id === 'string' && typeof c.paidAt === 'number' ? { id: c.id, paidAt: c.paidAt } : null;
}

const amount = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
/** Only whole, positive amounts come in from the server. */
export const readAmounts = (r: Partial<Wallet> | null | undefined): Wallet => ({ coins: amount(r?.coins), wood: amount(r?.wood), gems: amount(r?.gems) });

const giveable = (server: Partial<Wallet> | undefined): Wallet => (server ? readAmounts(server) : DAILY_REWARD);
/** What the daily reward gives now. */
export const useDailyAmounts = (): Wallet => {
  const server = useConfig((c) => c.config?.dailyReward);
  return giveable(server);
};

/** The server's "ready in" becomes a time on the phone's own clock. */
function setReadyIn(readyInMs: number) {
  const at = Date.now() + readyInMs - DAILY_COOLDOWN_MS;
  const { lastDailyClaimAt, setLastDailyClaimAt } = useQuests.getState();
  const bothReady = readyInMs === 0 && lastDailyClaimAt <= at;
  if (!bothReady && Math.abs(at - lastDailyClaimAt) > SAME_MS) setLastDailyClaimAt(at);
}

const notReadyIn = (err: unknown): number | null =>
  err instanceof ApiError && err.code === 'NOT_READY' && typeof (err.data as { readyInMs?: number })?.readyInMs === 'number'
    ? (err.data as { readyInMs: number }).readyInMs
    : null;

let asking = false;

/**
 * Takes the daily reward: asks the server, and without one the phone gives it as it always did.
 * What was given, or null when it is not time yet. The coins and "given" are always saved together.
 */
export async function claimDaily(): Promise<Wallet | null> {
  const { lastDailyClaimAt, dailyClaim, setDailyClaim } = useQuests.getState();
  if (asking || Date.now() < lastDailyClaimAt + DAILY_COOLDOWN_MS) return null;
  asking = true;
  // no answer last time: the same id again, so the server gives the reward it wrote down then
  const id = dailyClaim && !dailyClaim.paidAt ? dailyClaim.id : uuid.v4();
  setDailyClaim({ id, paidAt: 0 });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const answer = await Promise.race([
      claimDailyReward(APP_VERSION, id),
      new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new ApiError('OFFLINE')), WAIT_MS);
      }),
    ]);
    const reward = readAmounts(answer.reward);
    useWallet.getState().earn(reward);
    setReadyIn(answer.readyInMs);
    setDailyClaim(null);
    apiLog(`daily ${id} from the server`, reward);
    return reward;
  } catch (err) {
    const wait = notReadyIn(err);
    if (wait !== null) {
      setReadyIn(wait);
      setDailyClaim(null);
      apiLog(`daily: not yet, ready in ${Math.round(wait / 60000)} min`);
      return null;
    }
    const reward = giveable(useConfig.getState().config?.dailyReward);
    const now = Date.now();
    useWallet.getState().earn(reward);
    useQuests.getState().setLastDailyClaimAt(now);
    apiLog(`daily ${id} given by the phone (${err instanceof Error ? err.message : 'error'}), the server is told later`, reward);
    setDailyClaim({ id, paidAt: now }); // (an answer that still comes now is not looked at)
    return reward;
  } finally {
    clearTimeout(timer);
    asking = false;
  }
}

/** Tells the server about a reward the phone gave itself. Throws when it can not be reached. */
export async function reportDaily(): Promise<void> {
  const claim = useQuests.getState().dailyClaim;
  if (!claim?.paidAt) return;
  let wait: number | null = null;
  try {
    wait = (await claimDailyReward(APP_VERSION, claim.id, Math.max(0, Date.now() - claim.paidAt))).readyInMs;
  } catch (err) {
    wait = notReadyIn(err);
    if (wait === null && !(err instanceof ApiError && err.code === 'BAD_REQUEST')) throw err;
  }
  // a new one was taken in the meantime
  if (useQuests.getState().dailyClaim !== claim) return;
  if (wait !== null) setReadyIn(wait);
  useQuests.getState().setDailyClaim(null);
}

/** The time on the server counts, when it knows the player's last one and nothing is still open. */
export function followDaily({ known, readyInMs }: StateAnswer['daily'], lastDailyClaimAt: number): void {
  const now = useQuests.getState();
  if (known && !now.dailyClaim && now.lastDailyClaimAt === lastDailyClaimAt) setReadyIn(readyInMs);
}
