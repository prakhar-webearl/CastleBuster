import AsyncStorage from '@react-native-async-storage/async-storage';
import { uuid } from 'expo';
import { ApiError, request } from './client';
import { ENDPOINTS } from './endpoints';
import { API_URL } from './serverUrl';
import { GuestAnswer, ProfileAnswer, ProfileBody, RankingAnswer } from './types';

/** This phone's own secret key: the server gives the same player back for the same key. */
const INSTALL_KEY = 'ironfort_install_key_v1';
/** Kept per server, so changing between local and production never mixes the players up. */
export const TOKEN_KEY = `ironfort_token_v1:${API_URL}`;

async function installKey(): Promise<string> {
  const saved = await AsyncStorage.getItem(INSTALL_KEY);
  if (saved) return saved;
  const key = uuid.v4() + uuid.v4();
  await AsyncStorage.setItem(INSTALL_KEY, key);
  return key;
}

async function guestLogin(appVersion: string): Promise<string> {
  const { token } = await request<GuestAnswer>(ENDPOINTS.guest, {
    method: 'POST',
    body: { installKey: await installKey(), appVersion },
  });
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return token;
}

/** Runs a call that needs the player. No token yet, or not accepted any more: gets a new one, once. */
export async function asPlayer<T>(appVersion: string, call: (token: string) => Promise<T>): Promise<T> {
  const saved = await AsyncStorage.getItem(TOKEN_KEY);
  if (saved) {
    try {
      return await call(saved);
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== 'NO_AUTH') throw err;
    }
  }
  return call(await guestLogin(appVersion));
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
