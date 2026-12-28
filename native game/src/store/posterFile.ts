import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const folder = () => new Directory(Paths.document, 'posters');

/** The server gives every picture its own file name, so a new picture is a new file here. */
const fileName = (url: string) => (url.split(/[?#]/)[0].split('/').pop() ?? '').replace(/[^\w.-]/g, '_') || 'poster';

/** Where the picture is on this phone, or null when it is not downloaded yet. */
export function savedPoster(url: string): string | null {
  if (Platform.OS === 'web') return url;
  try {
    const file = new File(folder(), fileName(url));
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/** Downloads the picture if needed and removes older ones. */
export async function downloadPoster(url: string): Promise<void> {
  if (Platform.OS === 'web' || savedPoster(url)) return;
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  // under another name until it is complete: a cut download must never be shown
  const part = new File(dir, 'download.part');
  if (part.exists) part.delete();
  const done = await File.downloadFileAsync(url, part);
  const name = fileName(url);
  await done.move(new File(dir, name));
  for (const old of dir.list()) if (old instanceof File && old.name !== name) old.delete();
}
