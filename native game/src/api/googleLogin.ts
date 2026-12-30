import { Platform, TurboModuleRegistry } from 'react-native';
import { apiLog } from './apiLog';
import { ApiError } from './client';

// ┌─────────────────────────────────────────────────────────────┐
// │  GOOGLE CONSOLE KA "WEB" CLIENT ID YAHAN DAALO               │
// │  jaise '1234-abc.apps.googleusercontent.com'                 │
// │  Wahi id server par IRONFORT_GOOGLE_CLIENT_IDS mein bhi.     │
// │  Khaali ho to game mein Google button nahi dikhta.           │
// └─────────────────────────────────────────────────────────────┘
const GOOGLE_WEB_CLIENT_ID = '981832289933-bas2bvd7agbn8uo8pij45tgv3a7dv6uv.apps.googleusercontent.com';

type Lib = typeof import('@react-native-google-signin/google-signin');
let lib: Lib | null | undefined;

/** Google's part of the app; null when it is not in this build (made before it was added, Expo Go). */
function google(): Lib | null {
  if (lib !== undefined) return lib;
  // (asked first: loading the library without its native half shows a red error, even inside a try)
  if (!TurboModuleRegistry.get('RNGoogleSignin')) {
    apiLog('Google login is not in this build: no Google button');
    lib = null;
    return lib;
  }
  try {
    lib = require('@react-native-google-signin/google-signin') as Lib;
    lib.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  } catch (err) {
    apiLog('Google login is not in this build', err);
    lib = null;
  }
  return lib;
}

/** Android only for now: iOS needs its own client id and url scheme. */
export const hasGoogle = () => Platform.OS === 'android' && !!GOOGLE_WEB_CLIENT_ID && !!google();

/** Google's window takes a moment to come up: a second tap in that time must not open another one, the two would cancel each other. */
const OPENING_MS = 5000;
let askedAt = 0;
/** Google's own code for "another login is still open". */
const STILL_OPEN = '12502';

/** Lets the player pick a Google account. Its proof for the server, or null when they changed their mind. */
export async function askGoogle(): Promise<string | null> {
  const g = google();
  if (!g) throw new ApiError('GOOGLE');
  // (only for that moment, not until it ends: a login that never answers would block the button for good)
  if (Date.now() - askedAt < OPENING_MS) return null;
  askedAt = Date.now();
  try {
    await g.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    await g.GoogleSignin.signOut(); // (so it asks which account every time, not the last one by itself)
    const answer = await g.GoogleSignin.signIn();
    if (answer.type !== 'success') return null;
    if (!answer.data.idToken) throw new Error('no idToken: is the web client id right?');
    return answer.data.idToken;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    // (IN_PROGRESS: a newer login took this one's place, and that one gives the answer)
    if (code === g.statusCodes.SIGN_IN_CANCELLED || code === g.statusCodes.IN_PROGRESS) return null;
    // DEVELOPER_ERROR (10): package name or SHA-1 in Google Console is not this app's
    apiLog(`Google login failed, code ${code}`, err);
    if (String(code) === STILL_OPEN) throw new ApiError('GOOGLE_BUSY');
    throw new ApiError(code === g.statusCodes.PLAY_SERVICES_NOT_AVAILABLE ? 'NO_PLAY_SERVICES' : 'GOOGLE');
  } finally {
    askedAt = 0;
  }
}
