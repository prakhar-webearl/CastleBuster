import { getBanner, hasBanner } from '../features/banners';
import { usePlayer } from './playerStore';
import { useWallet } from './walletStore';

/** Pays for a banner and puts it on. False when there are not enough gems. */
export function buyBanner(id: string): boolean {
  const { profile, setProfile } = usePlayer.getState();
  const { gems } = getBanner(id);
  if (gems && !hasBanner(id, profile.banners)) {
    if (!useWallet.getState().spend({ gems })) return false;
    // right after the payment, so one save holds both
    setProfile((p) => ({ ...p, banner: id, banners: [...p.banners, id] }));
  } else {
    setProfile((p) => ({ ...p, banner: id }));
  }
  return true;
}
