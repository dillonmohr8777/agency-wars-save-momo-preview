export const fleet = ['vantage', 'clubsport', 'muscle', 'utility', 'pickup', 'sedan', 'van']
export const models = ['Meridian R', 'Endurance GT', 'Broad V8', 'Summit', 'Ridgeline', 'Executive', 'Courier']
export const finishes = [0xd61425, 0x1670c8, 0xf99708, 0x198576]
export const paints = ['Carmine', 'Atlantic', 'Amber', 'Evergreen']

export function revs(speed) {
  const v = Math.abs(speed)
  const gears = [0, 10, 17, 25, 34, 44, 55]
  const gear = Math.max(0, gears.findIndex((t) => t > v) - 1)
  const fraction = (v - gears[gear]) / (gears[gear + 1] - gears[gear])
  return {
    gear: speed < -0.15 ? 'R' : v < 0.15 ? 'N' : gear + 1,
    rpm: Math.round(Math.min(7600, gear ? 3840 + fraction * 2880 : 890 + fraction * 5830)),
  }
}
