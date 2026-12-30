import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Local reminders (no server): set when the player leaves the app, removed when they come
 * back, so nothing pops up while they are playing. Settings → Notifications turns them off.
 *
 *  - builder done:   when the block being built (castle or War Rig) is finished
 *  - daily reward:   when the next daily gift can be claimed
 *  - new quests:     next morning, 10:00, when the new Daily Quests are in
 *  - come back:      if the player has not opened the game for a day
 */

const SUPPORTED = Platform.OS === 'android' || Platform.OS === 'ios';
const CHANNEL = 'reminders';
const DAY = 24 * 60 * 60 * 1000;

if (SUPPORTED) {
  // (only scheduled while the app is closed, but if one lands while it is open, stay quiet)
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

let channelReady = false;
async function ensureChannel() {
  if (channelReady || Platform.OS !== 'android') return;
  channelReady = true;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Game reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: '#FFC300',
  }).catch(() => {});
}

/** Asks the phone for permission (only asks once; later calls just read the answer). */
export async function askReminderPermission(): Promise<boolean> {
  if (!SUPPORTED) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const res = await Notifications.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

export async function cancelReminders(): Promise<void> {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

export interface ReminderState {
  /** when the builder's current job ends (0 = nothing building) */
  builderEndsAt: number;
  /** The builder's own upgrade ends at (ms), 0 = none. */
  builderUpgradeEndsAt?: number;
  /** Hero training finishes at (ms), 0 = none. */
  trainEndsAt?: number;
  /** when the next daily gift can be claimed (0 or past = ready now: no reminder) */
  dailyRewardAt: number;
}

/** Replaces all reminders with the ones for this moment (call when the app goes to the background). */
export async function scheduleReminders(state: ReminderState, now = Date.now()): Promise<void> {
  if (!SUPPORTED) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();

    const at = (when: number, title: string, body: string) =>
      Notifications.scheduleNotificationAsync({
        content: { title, body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(when), channelId: CHANNEL },
      }).catch(() => {});

    const jobs: Promise<unknown>[] = [];
    if (state.builderEndsAt > now + 30_000) {
      jobs.push(at(state.builderEndsAt, 'Building done! 🔨', 'Your new block is ready. Come and build the next one!'));
    }
    if (state.builderUpgradeEndsAt && state.builderUpgradeEndsAt > now + 30_000) {
      jobs.push(at(state.builderUpgradeEndsAt, 'Builder upgraded! 🔨', 'Your builder is faster now. Come and build the next block!'));
    }
    if (state.trainEndsAt && state.trainEndsAt > now + 30_000) {
      jobs.push(at(state.trainEndsAt, 'Training done! 💪', 'Your hero levelled up. Come and train the next one!'));
    }
    if (state.dailyRewardAt > now + 60_000) {
      jobs.push(at(state.dailyRewardAt, 'Daily gift ready 🎁', 'Coins, wood and gems are waiting in your mail.'));
    }
    // next morning, 10:00 local time
    const d = new Date(now);
    const morning = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10, 0, 0).getTime();
    jobs.push(at(morning, 'New Daily Quests ⚔️', 'Fresh quests and rewards are in. Can you finish them all?'));
    // not opened for a day (a little after the morning one, so they never come together)
    const comeBack = Math.max(now + DAY, morning + 6 * 60 * 60 * 1000);
    jobs.push(at(comeBack, 'Your castle is waiting 🏰', 'The enemy is getting stronger. Jump back into battle!'));
    await Promise.all(jobs);
  } catch {
    // reminders are a nice-to-have: never break the game over them
  }
}
