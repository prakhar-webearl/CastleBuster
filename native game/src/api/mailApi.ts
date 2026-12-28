import { request } from './client';
import { ENDPOINTS } from './endpoints';
import { asPlayer } from './playerApi';
import { DailyAnswer, GiftAnswer, StateAnswer } from './types';

/** The mailbox, and when the daily reward is ready. */
export function fetchState(appVersion: string): Promise<StateAnswer> {
  return asPlayer(appVersion, (token) => request<StateAnswer>(ENDPOINTS.state, { token }));
}

export async function sendRead(appVersion: string, ids: string[]): Promise<void> {
  await asPlayer(appVersion, (token) => request(ENDPOINTS.mailRead, { method: 'POST', body: { ids }, token }));
}

/** The gift of a message. Asking again gives the same answer. */
export function claimGift(appVersion: string, id: string): Promise<GiftAnswer> {
  return asPlayer(appVersion, (token) => request<GiftAnswer>(ENDPOINTS.mailClaim(id), { method: 'POST', token }));
}

/** `id` = the phone's own for this one reward. `agoMs`: the phone gave it itself, that long ago. */
export function claimDailyReward(appVersion: string, id: string, agoMs?: number): Promise<DailyAnswer> {
  const body = agoMs === undefined ? { id } : { id, offline: true, agoMs };
  return asPlayer(appVersion, (token) => request<DailyAnswer>(ENDPOINTS.dailyClaim, { method: 'POST', body, token }));
}
