const MAX_TEXT = 400;
const SECRET = /token|installkey|password|email/i;

const short = (value: unknown): string => {
  if (value === undefined) return '';
  const text = JSON.stringify(value, (key, v) => (SECRET.test(key) ? '***' : v)) ?? '';
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}... (${text.length} chars)` : text;
};

/** Log of everything between the game and the server, in Metro's terminal. Not in the released game. */
export function apiLog(what: string, more?: unknown): void {
  if (__DEV__) console.log(`[API] ${what} ${more instanceof Error ? `${more.name}: ${more.message}` : short(more)}`);
}
