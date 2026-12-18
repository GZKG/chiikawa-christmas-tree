export interface TreeTier {
  baseY: number
  height: number
  radius: number
  twist: number
}

export const TREE_TIERS: TreeTier[] = [
  { baseY: 1.15, height: 3.4, radius: 4.45, twist: 0.15 },
  { baseY: 2.65, height: 3.2, radius: 3.85, twist: 0.72 },
  { baseY: 4.05, height: 3.0, radius: 3.15, twist: 1.25 },
  { baseY: 5.35, height: 2.75, radius: 2.45, twist: 1.84 },
  { baseY: 6.55, height: 2.55, radius: 1.75, twist: 2.35 },
  { baseY: 7.55, height: 2.35, radius: 1.1, twist: 2.86 },
]

export const TREE_BOTTOM_Y = 1.05
export const TREE_TOP_Y = 9.9
export const TREE_STAR_Y = 10.48

export function treeRadiusAt(y: number): number {
  let radius = 0
  for (const tier of TREE_TIERS) {
    if (y < tier.baseY || y > tier.baseY + tier.height) continue
    const progress = (y - tier.baseY) / tier.height
    radius = Math.max(radius, tier.radius * (1 - progress) * 1.07)
  }
  return radius
}

export function treeSurfacePoint(
  y: number,
  angle: number,
  offset = 0.25,
): [number, number, number] {
  const radius = treeRadiusAt(y) + offset
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
}

