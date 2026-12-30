import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { ApiError, request } from '../api/client';
import { askGoogle } from '../api/googleLogin';
import { fetchAccount, fetchSave, holdPlayer, INSTALL_KEY, newInstallKey, releasePlayer, sendGoogleLink, sendGoogleLogin, sendLogin, sendProfile, sendRegister, sendSave, TOKEN_KEY } from '../api/playerApi';
import { ENDPOINTS } from '../api/endpoints';
import { AccountAnswer, LoginAnswer } from '../api/types';
import { STORAGE_KEY } from '../utils/storage';
import { CODE_KEY, LOGIN_KEY, useAccount } from './accountStore';
import { useCastle } from './castleStore';
import { APP_VERSION } from './configStore';
import { useHeroes } from './heroStore';
import { MAILS_KEY, useMail } from './mailStore';
import { countPlayTime } from './playClock';
import { usePlayer } from './playerStore';
import { useQuests } from './questStore';
import { holdSaving } from './saveGame';
import { backupBody, profileBody } from './serverSync';
import { useWallet } from './walletStore';

/**
 * Email and password, or Google, so the same player can go on with their game on another phone. Nobody needs
 * them: a guest plays on as always. (The server's side: game_api, account.Controller.js)
 */

export const PASSWORD_MIN = 6;
export const readEmail = (typed: string) => typed.trim().toLowerCase();
export const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Goes up when another player's game is on the phone: the whole game starts anew with it (App.tsx). */
export const useGameTurn = create<{ turn: number }>()(() => ({ turn: 0 }));

/** An account the server let us into. Nothing on the phone has changed yet. */
export interface FoundAccount {
  email: string;
  /** Google is connected to it (as far as the phone knows). */
  google: boolean;
  answer: LoginAnswer;
  /** The player of this phone already: only the login is new, the game stays as it is. */
  same: boolean;
  /** Their game as it goes on the phone. */
  save: object;
}

/**
 * Asks the server which login this player has. The phone may not know: the answer to "create" or
 * "connect" is lost when the game closes right then. Gives back the email of a password login.
 */
export async function learnAccount(): Promise<string | null> {
  const { email, google } = await fetchAccount(APP_VERSION);
  const known = email ?? google;
  if (known) useAccount.getState().setLogin({ email: known, byLogin: useAccount.getState().byLogin, google: !!google });
  return email ?? null;
}

/** Create account: the guest of this phone gets an email and password. */
export async function register(email: string, password: string): Promise<void> {
  try {
    await sendRegister(APP_VERSION, email, password);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== 'ALREADY_REGISTERED') throw err;
    // the answer to an earlier try got lost, or it was done before the game was installed again
    if ((await learnAccount()) !== email) throw err;
    return;
  }
  useAccount.getState().setLogin({ email, byLogin: false, google: false });
}

/** Connects Google to the player of this phone. False when they changed their mind. */
export async function connectGoogle(): Promise<boolean> {
  const idToken = await askGoogle();
  if (!idToken) return false;
  await linkGoogle(idToken);
  return true;
}

async function linkGoogle(idToken: string): Promise<void> {
  const { google } = await sendGoogleLink(APP_VERSION, idToken).catch(async (err) => {
    // another Google account has this game already: the popup then shows which one
    if (err instanceof ApiError && err.code === 'ALREADY_REGISTERED') await learnAccount();
    throw err;
  });
  const { email, byLogin } = useAccount.getState();
  useAccount.getState().setLogin({ email: email ?? google ?? 'Google', byLogin, google: true });
}

/**
 * The one Google button of a guest: the account's player when it has one, otherwise this phone's
 * player gets it ('linked'). Null when they changed their mind.
 */
export async function goWithGoogle(): Promise<FoundAccount | 'linked' | null> {
  const idToken = await askGoogle();
  if (!idToken) return null;
  let answer: LoginAnswer;
  try {
    answer = await sendGoogleLogin(APP_VERSION, idToken);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== 'NO_ACCOUNT') throw err;
    await linkGoogle(idToken);
    return 'linked';
  }
  // (the server knows the email; the phone shows it)
  const { email, google } = await request<AccountAnswer>(ENDPOINTS.account, { token: answer.token });
  return fetchFound(email ?? google ?? 'Google', true, answer);
}

/** Checks email and password and fetches the backup, so nothing can go wrong halfway later. */
export async function findAccount(email: string, password: string): Promise<FoundAccount> {
  const answer = await sendLogin(APP_VERSION, email, password);
  // (only decides whether "Connect Google" is offered, so an answer that fails does not matter)
  const google = await request<AccountAnswer>(ENDPOINTS.account, { token: answer.token }).then((a) => !!a.google, () => false);
  return fetchFound(email, google, answer);
}

async function fetchFound(email: string, google: boolean, answer: LoginAnswer): Promise<FoundAccount> {
  const same = answer.code === useAccount.getState().code;
  if (same) return { email, google, answer, same, save: {} };
  if (!answer.savedAt) {
    // never backed up: what the server knows about them, and a new game
    const { name, avatar, banner, heroes, badges, trophies } = answer;
    return { email, google, answer, same, save: { sharedTrophies: true, trophies, profile: { name, avatar, banner, heroes, badges } } };
  }
  const { save } = await fetchSave(answer.token);
  if (!Array.isArray(save?.playerCastle) || !Array.isArray(save.ownedUnits)) throw new ApiError('SERVER_ERROR');
  return { email, google, answer, same, save };
}

/**
 * Puts another player on the phone. Everything is written in one go, so a phone that dies here never
 * has one player's game with the other's login (that would go over their backup).
 */
async function changePlayer(values: { save: string; token: string; login: string; code: string; installKey?: string }): Promise<void> {
  countPlayTime();
  holdPlayer();
  holdSaving(true);
  try {
    await AsyncStorage.multiSet([
      [STORAGE_KEY, values.save],
      [TOKEN_KEY, values.token],
      [LOGIN_KEY, values.login],
      [CODE_KEY, values.code],
      [MAILS_KEY, '[]'],
      ...(values.installKey ? [[INSTALL_KEY, values.installKey] as [string, string]] : []),
    ]);
  } catch (err) {
    holdSaving(false);
    releasePlayer();
    throw err;
  }
  // as at the game's start: the new save is then read into empty stores (which ends both holds)
  useWallet.setState(useWallet.getInitialState(), true);
  usePlayer.setState(usePlayer.getInitialState(), true);
  useCastle.setState(useCastle.getInitialState(), true);
  useHeroes.setState(useHeroes.getInitialState(), true);
  useQuests.setState(useQuests.getInitialState(), true);
  useMail.setState(useMail.getInitialState(), true);
  useAccount.setState(useAccount.getInitialState(), true);
  useGameTurn.setState((g) => ({ turn: g.turn + 1 }));
}

/** Goes on as this account. Another player's game takes the place of the one on the phone. */
export async function enterAccount({ email, google, answer, same, save }: FoundAccount): Promise<void> {
  if (same) {
    await AsyncStorage.setItem(TOKEN_KEY, answer.token);
    useAccount.getState().setLogin({ email, byLogin: useAccount.getState().byLogin, google });
    return;
  }
  await changePlayer({
    save: JSON.stringify(save),
    token: answer.token,
    login: JSON.stringify({ email, byLogin: true, google }),
    code: answer.code,
  });
}

/** Leaves the account: first its newest game goes to the server, then the phone starts a new guest. */
export async function logOut(): Promise<void> {
  await sendProfile(APP_VERSION, profileBody());
  await sendSave(APP_VERSION, backupBody());
  // (a new key: with the old one the server would give back the player who just left)
  await changePlayer({ save: '', token: '', login: '', code: '', installKey: newInstallKey() });
}

/** What went wrong, for the player. */
export function loginProblem(err: unknown): string {
  switch (err instanceof ApiError ? err.code : '') {
    case 'WRONG_LOGIN': return 'Email or password is wrong.';
    case 'EMAIL_TAKEN': return 'This email already has an account. Log in instead.';
    case 'ALREADY_REGISTERED': return 'This game already has this account. Log out to use another one.';
    case 'PASSWORD_ACCOUNT': return 'This email has a password. Log in with it, then connect Google.';
    case 'GOOGLE_TAKEN': return 'This Google account belongs to another player.';
    case 'NO_PLAY_SERVICES': return 'Google Play services are missing or too old.';
    case 'GOOGLE_BUSY': return 'Google is still busy. Wait a moment and try again.';
    case 'WRONG_GOOGLE':
    case 'GOOGLE': return 'Google login did not work. Try again.';
    case 'NOT_FOUND':
    case 'SERVER_SETUP': return 'Google login is not ready yet.';
    case 'TOO_MANY': return 'Too many wrong tries. Try again in 15 minutes.';
    case 'BLOCKED': return 'This account is blocked.';
    case 'NO_AUTH': return 'Please log in again first.';
    case 'BAD_REQUEST': return 'Check your email and password.';
    case 'OFFLINE': return 'No connection to the server. Try again.';
    default: return 'Something went wrong. Try again.';
  }
}
