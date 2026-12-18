// The painted pictures every screen uses as its background (home, Units, Castle builder…).
// Arena themes: a lake + wooden dock. Mad Max themes: the road is painted in.
// Rows are picture pixels: rig = where the tank's wheels stand (back half of the road,
// just above the yellow dashes), walk = the crew's feet on the road's front half.

export const PAINTED_DOCK_BGS: Record<string, { src: any; w: number }> = {
  jungle: { src: require('../../../assets/backgrounds/home_bg_jungle_dock.webp'), w: 1460 },
  desert: { src: require('../../../assets/backgrounds/home_bg_desert_dock.webp'), w: 1457 },
  snow: { src: require('../../../assets/backgrounds/home_bg_snow_dock.webp'), w: 1457 },
  lava: { src: require('../../../assets/backgrounds/home_bg_lava_dock.webp'), w: 1457 },
  crystal: { src: require('../../../assets/backgrounds/home_bg_crystal_dock.webp'), w: 1457 },
};

export const PAINTED_ROAD_BGS: Record<string, { src: any; w: number; h: number; rig: number; walk: number }> = {
  madmax_jungle: { src: require('../../../assets/backgrounds/home_bg_madmax_jungle_road.webp'), w: 1457, h: 672, rig: 492, walk: 538 },
  madmax_snow: { src: require('../../../assets/backgrounds/home_bg_madmax_snow_road.webp'), w: 1457, h: 672, rig: 492, walk: 536 },
  madmax_crystal: { src: require('../../../assets/backgrounds/home_bg_madmax_crystal_road.webp'), w: 1512, h: 672, rig: 511, walk: 552 },
  madmax_lava: { src: require('../../../assets/backgrounds/home_bg_madmax_lava_road.webp'), w: 1520, h: 640, rig: 513, walk: 556 },
};

/** The background picture for a theme (falls back to the jungle lake). */
export function paintedBgFor(theme: string): any {
  return (PAINTED_DOCK_BGS[theme] ?? PAINTED_ROAD_BGS[theme] ?? PAINTED_DOCK_BGS.jungle).src;
}
