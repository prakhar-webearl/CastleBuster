import { create } from 'zustand';
import { STARTING_POWERS } from '../features/economy/gemShop';
import { Setter, setter } from './setter';

/** What the player can spend. */
export interface Wallet {
  coins: number;
  wood: number;
  gems: number;
}
/** A price or a reward: only the parts it has. */
export type Amounts = Partial<Wallet>;

/** What a new player starts with. */
export const STARTING_WALLET: Wallet = { coins: 150, wood: 100, gems: 10 };

interface WalletStore extends Wallet {
  /** Owned shields / bombs, kept across battles. */
  powerInv: { shield: number; bomb: number };
  setPowerInv: Setter<{ shield: number; bomb: number }>;
  /** Rewards: adds to the wallet. */
  earn: (reward: Amounts) => void;
  /** Pays the whole price, or nothing at all: false when the player cannot afford it. */
  spend: (price: Amounts) => boolean;
  /** Puts back a saved wallet (parts missing from the save keep their value). */
  load: (saved: Amounts) => void;
  /** Back to what a new player has. */
  reset: () => void;
}

/**
 * Coins, wood and gems: the only place they change.
 *  - in a component: `const coins = useWallet((w) => w.coins)`
 *  - anywhere else:  `useWallet.getState().spend({ coins: 50 })`
 */
export const useWallet = create<WalletStore>()((set, get) => ({
  ...STARTING_WALLET,
  powerInv: { ...STARTING_POWERS },
  setPowerInv: setter(set, 'powerInv'),
  earn: ({ coins = 0, wood = 0, gems = 0 }) =>
    set((w) => ({ coins: w.coins + coins, wood: w.wood + wood, gems: w.gems + gems })),
  spend: ({ coins = 0, wood = 0, gems = 0 }) => {
    const w = get();
    if (w.coins < coins || w.wood < wood || w.gems < gems) return false;
    set({ coins: w.coins - coins, wood: w.wood - wood, gems: w.gems - gems });
    return true;
  },
  load: (saved) =>
    set((w) => ({
      coins: typeof saved.coins === 'number' ? saved.coins : w.coins,
      wood: typeof saved.wood === 'number' ? saved.wood : w.wood,
      gems: typeof saved.gems === 'number' ? saved.gems : w.gems,
    })),
  reset: () => set({ ...STARTING_WALLET, powerInv: { ...STARTING_POWERS } }),
}));
