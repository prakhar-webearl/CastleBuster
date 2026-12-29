/** The background of the player's card, on the Profile page and on the home page. */
export interface Banner {
  id: string;
  name: string;
  /** Colours of the card. A design banner shows its picture over them. */
  colors: readonly [string, string, ...string[]];
  border: string;
  /** Colours go from left to right (free ones: from top to bottom). */
  across?: boolean;
  image?: number;
  /** Price; none = free for everyone. */
  gems?: number;
}

const design = (id: string, name: string, gems: number, color: string, border: string, image: number): Banner =>
  ({ id, name, gems, colors: [color, color], border, image });
const color = (id: string, name: string, colors: Banner['colors'], border: string): Banner =>
  ({ id, name, gems: 25, colors, border, across: true });

/** The ids are in the players' saves: never change one. */
export const FREE_BANNERS: Banner[] = [
  { id: 'blue', name: 'Blue', colors: ['#175073', '#0D314B'], border: '#3B82AA' },
  { id: 'green', name: 'Green', colors: ['#15803D', '#166534'], border: '#4ADE80' },
  { id: 'purple', name: 'Purple', colors: ['#7E22CE', '#581C87'], border: '#C084FC' },
  { id: 'gold', name: 'Gold', colors: ['#CA8A04', '#A16207'], border: '#FACC15' },
];
export const PREMIUM_BANNERS: Banner[] = [
  design('volcano', 'Volcano', 60, '#8E1C1A', '#FF9A3D', require('../../assets/banners/volcano.webp')),
  design('frost', 'Frost Peak', 60, '#2375B8', '#A8ECFF', require('../../assets/banners/frost.webp')),
  design('jungle', 'Wild Jungle', 60, '#0C6242', '#B6F26A', require('../../assets/banners/jungle.webp')),
  design('galaxy', 'Galaxy', 80, '#3B1478', '#C79BFF', require('../../assets/banners/galaxy.webp')),
  design('thunder', 'Thunder', 80, '#2A4488', '#8FD0FF', require('../../assets/banners/thunder.webp')),
  design('royal', 'Royal Crown', 100, '#7C1FB5', '#FFD76A', require('../../assets/banners/royal.webp')),
  design('sunset', 'Castle Sunset', 100, '#C23A7A', '#FFC27A', require('../../assets/banners/sunset.webp')),
  design('dragon', 'Dragon Eye', 150, '#5A0C1A', '#FF7A5C', require('../../assets/banners/dragon.webp')),
  color('ocean', 'Ocean', ['#0B3FA8', '#0FA3C9', '#4FE3D0'], '#8FF5EA'),
  color('sunrise', 'Sunrise', ['#C2256B', '#F2643D', '#FFC04A'], '#FFE08A'),
  color('berry', 'Berry', ['#5A1FB8', '#B62FC4', '#FF6FB5'], '#FFB3E0'),
  color('lime', 'Lime', ['#0C6B4F', '#2FA84A', '#B8E04A'], '#E2FF8F'),
  color('ruby', 'Ruby', ['#5C0A1E', '#C01B34', '#FF5C5C'], '#FFA8A0'),
  color('midnight', 'Midnight', ['#0A0F2C', '#243B8A', '#6A7BE8'], '#A9B8FF'),
];

const ALL = [...FREE_BANNERS, ...PREMIUM_BANNERS];
export const getBanner = (id: string): Banner => ALL.find((b) => b.id === id) ?? FREE_BANNERS[0];
export const hasBanner = (id: string, bought: string[]) => !getBanner(id).gems || bought.includes(id);
