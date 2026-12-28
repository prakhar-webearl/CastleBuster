/** Same use as a React state setter: a new value, or a function of the old one. */
export type Setter<T> = (next: T | ((prev: T) => T)) => void;

/** Setter for one field of a store. Nothing happens when the value stays the same. */
export function setter<S, K extends keyof S>(set: (change: (state: S) => S | Partial<S>) => void, key: K): Setter<S[K]> {
  return (next) =>
    set((state) => {
      const value = typeof next === 'function' ? (next as (prev: S[K]) => S[K])(state[key]) : next;
      return Object.is(value, state[key]) ? state : ({ [key]: value } as unknown as Partial<S>);
    });
}
