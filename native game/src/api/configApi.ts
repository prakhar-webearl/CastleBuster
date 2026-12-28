import { request } from './client';
import { ENDPOINTS } from './endpoints';
import { ConfigAnswer } from './types';

/** Everything the server wants the game to show. `version` = the one the phone already has. */
export function fetchConfig(appVersion: string, version = ''): Promise<ConfigAnswer> {
  const query = `appVersion=${encodeURIComponent(appVersion)}&version=${encodeURIComponent(version)}`;
  return request<ConfigAnswer>(`${ENDPOINTS.config}?${query}`);
}
