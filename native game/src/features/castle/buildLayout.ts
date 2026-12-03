import { BlockMaterial, CastleCell } from '../../types/game';
import anchors from './castleAnchors.json';

export interface LayoutDrawItem {
  id: string;
  col: number;
  row: number;
  material: BlockMaterial;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isBuilding: boolean;
  buildEndsAt?: number;
}

/**
 * Pure function: converts CastleCell[] into positioned draw items
 * anchored above hull.floorAnchor_0.
 *
 * y_of_row_n = floorAnchor_0.y - ((n + 1) * slotHeight + n * gapY)
 */
export function buildLayout(
  blocks: CastleCell[],
  nowMs: number = Date.now()
): LayoutDrawItem[] {
  const { floorAnchor_0 } = anchors.hull;
  const { width, height, gapX, gapY } = anchors.slot;

  const items: LayoutDrawItem[] = blocks.map((b) => {
    const x = floorAnchor_0.x + b.col * (width + gapX);
    const y = floorAnchor_0.y - ((b.row + 1) * height + b.row * gapY);
    const isBuilding = !!(b.buildEndsAt && b.buildEndsAt > nowMs);
    return {
      id: `${b.col}_${b.row}`,
      col: b.col,
      row: b.row,
      material: b.material,
      x,
      y,
      width,
      height,
      zIndex: 10 + b.row * 3 + b.col,
      isBuilding,
      buildEndsAt: b.buildEndsAt,
    };
  });

  return items.sort((a, b) => a.zIndex - b.zIndex);
}

/**
 * Pure function: returns screen coordinates for a given (col, row) empty slot.
 */
export function getSlotPosition(col: number, row: number): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const { floorAnchor_0 } = anchors.hull;
  const { width, height, gapX, gapY } = anchors.slot;
  return {
    x: floorAnchor_0.x + col * (width + gapX),
    y: floorAnchor_0.y - ((row + 1) * height + row * gapY),
    width,
    height,
  };
}
