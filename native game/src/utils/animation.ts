import { Platform } from 'react-native';

/**
 * The native animated driver only exists on iOS/Android. On web, turning it on
 * makes React Native Web log a warning and fall back to JS animation anyway,
 * so it is switched off there.
 */
export const NATIVE_DRIVER = Platform.OS !== 'web';
