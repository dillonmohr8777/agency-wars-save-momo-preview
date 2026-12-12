// Combat rig IDs are explicit. Pedestrians, shopkeepers and couriers cannot
// be selected by combat targeting, even while they share a city block.
export const fightBases = Object.freeze([6, 7, 6, 7, 8, 8])
export function fightingStyle(s, foe) {
  if (s.arena || !foe.chief) return foe.style
  return [0, 1, 2, 4, 5][s.beat.amount - 1] ?? 5
}
export function combatModel(style) {
  if (!Number.isInteger(style) || style < 0 || style >= fightBases.length)
    throw Error('Unknown fighting style')
  return fightBases[style]
}
