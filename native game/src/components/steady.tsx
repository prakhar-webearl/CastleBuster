import React, { useLayoutEffect, useState } from 'react';

type Bag = Record<string, unknown>;

const same = (a: unknown, b: unknown) =>
  Object.is(a, b) || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

/**
 * For a big page whose parent draws often: it is drawn again only when a value it is given really
 * changed. Its callbacks may be new functions every time; the page keeps one of each, which always
 * calls the newest. With `hold` it stays exactly as it was (it is out of sight).
 */
export function steady<P extends object>(Page: React.ComponentType<P>) {
  const Memo = React.memo(Page) as unknown as React.ComponentType<Bag>;
  return function Steady({ hold, ...rest }: P & { hold?: boolean }) {
    const given = rest as Bag;
    const [kept] = useState(() => ({ shown: null as Bag | null, latest: given, calls: {} as Bag }));
    useLayoutEffect(() => { kept.latest = given; });
    if (!hold || !kept.shown) {
      const next: Bag = {};
      for (const key of Object.keys(given)) {
        const value = given[key];
        if (typeof value === 'function') {
          kept.calls[key] ??= (...args: unknown[]) => (kept.latest[key] as ((...a: unknown[]) => unknown) | undefined)?.(...args);
          next[key] = kept.calls[key];
        } else {
          next[key] = kept.shown && same(kept.shown[key], value) ? kept.shown[key] : value;
        }
      }
      kept.shown = next;
    }
    return <Memo {...kept.shown} />;
  };
}
