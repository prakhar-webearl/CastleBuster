/** Every address of the server the game uses. */
export const ENDPOINTS = {
  config: '/config',
  guest: '/player/guest',
  register: '/player/register',
  login: '/player/login',
  googleLogin: '/player/google/login',
  googleLink: '/player/google/link',
  account: '/player/account',
  profile: '/player/profile',
  save: '/player/save',
  ranking: '/player/ranking',
  state: '/player/state',
  mailRead: '/mail/read',
  mailClaim: (id: string) => `/mail/${id}/claim`,
  dailyClaim: '/reward/daily/claim',
} as const;
