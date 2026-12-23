// The ringside announcer, plus the few story lines that live outside the script tables.
import { rings, rivals, fightTips } from './brawl.js'
export { fightTips }
const count = ['one', 'two', 'three', 'four', 'five', 'six']
export const announcer = {
  rounds: rivals.map((rival, i) => 'Round ' + count[i] + '. ' + rings[i >> 1] + '. ' + rival + '!'),
  practice: 'Practice round.',
  wave: 'Next wave!',
  won: 'Round won!',
  clear: 'Wave clear!',
  time: 'Time up!',
  lost: 'Defeat.',
  rest: 'Catch your breath. The next wave is on the way.',
  champion: 'Six rounds down. All three arenas are yours.',
  moves: ['Meteor drop!', 'Reversal!', 'Momo overdrive!', 'Guard break!', 'Perfect parry!', 'Lift off!'],
}
export const homecoming =
  'The market is open. Rafi hands you the keys. From the passenger seat, two white eyes blink back at you.'
export const trailhead = 'Follow the ridge. Momo’s antenna is glowing just past the path.'
export const premise =
  'Crownline is erasing the shop names in Brickside. Help Momo put five neighborhood stations back on the air.'
