import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from 'expo';
import { useAccount } from '../store/accountStore';
import { ApiError, request } from './client';
import { ENDPOINTS } from './endpoints';
import { API_URL } from './serverUrl';
import { AccountAnswer, GuestAnswer, LoginAnswer, ProfileAnswer, ProfileBody, RankingAnswer, SaveAnswer } from './types';

/** This phone's own secret key: the server gives the same player back for the same key. */
export const INSTALL_KEY = 'ironfort_install_key_v1';
/** Kept per server, so changing between local and production never mixes the players up. */
export const TOKEN_KEY = `ironfort_token_v1:${API_URL}`;

export const newInstallKey = () => uuid.v4() + uuid.v4();

async function installKey(): Promise<string> {
  const saved = await AsyncStorage.getItem(INSTALL_KEY);
  if (saved) return saved;
  const key = newInstallKey();
  await AsyncStorage.setItem(INSTALL_KEY, key);
  return key;
}

// While another player takes over this phone (store/login.ts), no call may mix the two: one that began
// before counts as not answered, and none begins until the new player's game is in.
let turn = 0;
let held = false;
export function holdPlayer(): void {
  held = true;
  turn += 1;
}
export function releasePlayer(): void {
  held = false;
}

async function guestLogin(appVersion: string, stillSame: () => void): Promise<string> {
  const { token } = await request<GuestAnswer>(ENDPOINTS.guest, {
    method: 'POST',
    body: { installKey: await installKey(), appVersion },
  });
  stillSame();
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return token;
}

/**
 * Runs a call that needs the player. No token yet, or not accepted any more: gets a new one, once.
 * Not for a player who came here with email and password: this phone's guest is someone else, so
 * they have to log in again.
 */
export async function asPlayer<T>(appVersion: string, call: (token: string) => Promise<T>): Promise<T> {
  const mine = turn;
  const stillSame = () => {
    if (held || mine !== turn) throw new ApiError('OFFLINE');
  };
  const run = async (token: string) => {
    stillSame();
    const answer = await call(token);
    stillSame();
    return answer;
  };
  stillSame();
  const saved = await AsyncStorage.getItem(TOKEN_KEY);
  const noAuth = saved
    ? await run(saved).then((answer) => ({ answer }), (err) => {
        if (!(err instanceof ApiError) || err.code !== 'NO_AUTH') throw err;
        return err;
      })
    : new ApiError('NO_AUTH');
  if (!(noAuth instanceof ApiError)) return noAuth.answer;
  stillSame();
  if (useAccount.getState().byLogin) {
    useAccount.setState({ needLogin: true });
    throw noAuth;
  }
  return run(await guestLogin(appVersion, stillSame));
}

/** Gives this player an email and password; it stays the same player. */
export function sendRegister(appVersion: string, email: string, password: string): Promise<AccountAnswer> {
  return asPlayer(appVersion, (token) => request<AccountAnswer>(ENDPOINTS.register, { method: 'POST', body: { email, password }, token }));
}

export function fetchAccount(appVersion: string): Promise<AccountAnswer> {
  return asPlayer(appVersion, (token) => request<AccountAnswer>(ENDPOINTS.account, { token }));
}

/** The player of this email. Nothing on the phone changes yet. */
export function sendLogin(appVersion: string, email: string, password: string): Promise<LoginAnswer> {
  return request<LoginAnswer>(ENDPOINTS.login, { method: 'POST', body: { email, password, appVersion } });
}

/** The player of this Google account. NO_ACCOUNT = nobody connected it yet. */
export function sendGoogleLogin(appVersion: string, idToken: string): Promise<LoginAnswer> {
  return request<LoginAnswer>(ENDPOINTS.googleLogin, { method: 'POST', body: { idToken, appVersion } });
}

/** Connects a Google account to this player; it stays the same player. */
export function sendGoogleLink(appVersion: string, idToken: string): Promise<AccountAnswer> {
  return asPlayer(appVersion, (token) => request<AccountAnswer>(ENDPOINTS.googleLink, { method: 'POST', body: { idToken }, token }));
}

/** The backup of the player of this token (who may not be the phone's player yet). */
export function fetchSave(token: string): Promise<SaveAnswer> {
  return request<SaveAnswer>(ENDPOINTS.save, { token });
}

export function sendProfile(appVersion: string, profile: ProfileBody): Promise<ProfileAnswer> {
  return asPlayer(appVersion, (token) => request<ProfileAnswer>(ENDPOINTS.profile, { method: 'PUT', body: profile, token }));
}

export function fetchRanking(appVersion: string): Promise<RankingAnswer> {
  return asPlayer(appVersion, (token) => request<RankingAnswer>(ENDPOINTS.ranking, { token }));
}

/** Backup of the whole game, and the player at a glance. */
export async function sendSave(appVersion: string, backup: { save: object; progress: object }): Promise<void> {
  await asPlayer(appVersion, (token) => request(ENDPOINTS.save, { method: 'PUT', body: { ...backup, appVersion }, token }));
}
