import { useEffect } from 'react';
import { create } from 'zustand';
import type { ShopTab } from './ShopScreen';

/**
 * What is open over the home page. Kept outside MainMenu on purpose: as its own state, opening a
 * popup drew the whole home page again first, and the popup came more than a second late on a slow phone.
 */
type HomePopup = 'settings' | 'mail' | 'cards';
interface HomeState {
  popup: HomePopup | null;
  shop: ShopTab | null;
  /** Another page lies over the home page (it stays made underneath, so going back is instant). */
  covered: boolean;
  /** The shop, which fills the screen, has faded in. */
  shopUp: boolean;
}

const CLOSED: HomeState = { popup: null, shop: null, covered: false, shopUp: false };
export const useHome = create<HomeState>()(() => CLOSED);

export const openPopup = (popup: HomePopup) => useHome.setState({ popup });
export const closePopup = () => useHome.setState({ popup: null });

/** Nothing of the home page can be seen, so nothing on it needs to move. */
const asleep = (h: HomeState) => h.covered || h.shopUp;

/**
 * Runs `start` while the home page can be seen, and what it gives back when it goes out of sight.
 * It draws nothing again: the pages that open over the home page need that time themselves.
 */
export function useWhileSeen(start: () => (() => void) | void, on: unknown[]) {
  useEffect(() => {
    let stop: (() => void) | void;
    let runs = false;
    const look = () => {
      const seen = !asleep(useHome.getState());
      if (seen === runs) return;
      runs = seen;
      if (seen) stop = start();
      else stop?.();
    };
    look();
    const off = useHome.subscribe(look);
    return () => {
      off();
      if (runs) stop?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, on);
}
