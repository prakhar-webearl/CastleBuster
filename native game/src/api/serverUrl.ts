import { NativeModules } from 'react-native';

// ┌─────────────────────────────────────────────────────────────┐
// │  SERVER BADALNA HO TO SIRF YAHAN BADLO                      │
// │  'local'       = aapke computer wala server                 │
// │  'production'  = Render wala (deploy kiya hua) server       │
// └─────────────────────────────────────────────────────────────┘
const SERVER: 'local' | 'production' = 'production';

const PRODUCTION_URL = 'https://game-api-009m.onrender.com';

const LOCAL_PORT = 8000;
// Khaali rakho: computer ka IP apne aap mil jata hai (wahi jisse `expo start` chal raha hai).
// Na mile to yahan likho, jaise '192.168.1.5'.
const LOCAL_IP = '';

/** The computer the running code was loaded from (`expo start`), so its server is there too. */
function computerAddress(): string {
  const source = NativeModules.SourceCode;
  const script: string = source?.getConstants?.().scriptURL ?? source?.scriptURL ?? '';
  return /^https?:\/\/([^/:]+)/.exec(script)?.[1] ?? 'localhost';
}

// An APK given to players never looks for a local server, whatever SERVER says.
const useLocal = __DEV__ && SERVER === 'local';

export const API_URL = `${useLocal ? `http://${LOCAL_IP || computerAddress()}:${LOCAL_PORT}` : PRODUCTION_URL}/api/ironfort`;
