import { TurboModule, TurboModuleRegistry } from 'react-native';

interface ClipboardModule extends TurboModule {
  setString(text: string): void;
}

/** Puts text on the phone's clipboard (React Native's own module). False when it is not there. */
export function copyText(text: string): boolean {
  const clipboard = TurboModuleRegistry.get<ClipboardModule>('Clipboard');
  clipboard?.setString(text);
  return !!clipboard;
}
