// Quarter turns clockwise from noon. Links run A to B, B to A, B to C,
// then C to B. Each shaft turns clockwise while the linked gears can run
// in either direction. No extra history is required in a saved game.
const gearsets = [
  { links: [1, 1, 1, 1], turns: [1, 0, 1], rule: 'Neighbors turn with you.' },
  { links: [-1, -1, -1, -1], turns: [1, 2, 1], rule: 'Neighbors turn back.' },
  { links: [-1, 1, 1, -1], turns: [2, 2, 1], rule: 'A and C reverse B. B advances both.' },
  { links: [1, -1, -1, 1], turns: [3, 1, 2], rule: 'A and C advance B. B reverses both.' },
  { links: [1, -1, 1, -1], turns: [2, 3, 3], rule: 'Left neighbor turns back. Right turns forward.' },
]
const tables = new Map()
const code = ([a, b, c]) => a + 4 * b + 16 * c
const letters = ['A', 'B', 'C']
const directions = ['Up', 'Right', 'Down', 'Left']

function shift(index, state, dial, turns) {
  const links = gearsets[index].links
  const step = (i, amount) => {
    state[i] = (state[i] + amount + 4) % 4
  }
  step(dial, turns)
  if (dial > 0) step(dial - 1, turns * links[2 * dial - 1])
  if (dial < 2) step(dial + 1, turns * links[2 * dial])
  return state
}

export function validRelay(state) {
  return (
    Array.isArray(state) &&
    state.length === 3 &&
    [0, 1, 2].every((i) => Number.isInteger(state[i]) && state[i] >= 0 && state[i] < 4)
  )
}
export function startRelay(index) {
  const state = [0, 0, 0]
  gearsets[index].turns.forEach((turns, dial) => shift(index, state, dial, -turns))
  return state
}
export function turnRelay(index, state, dial) {
  if (!Number.isInteger(dial) || dial < 0 || dial > 2) return state
  return shift(index, state, dial, 1)
}
export function solvedRelay(index, state) {
  return validRelay(state) && code(state) === 0
}
export function relayHint(index, state) {
  if (!validRelay(state) || solvedRelay(index, state)) return -1
  // A reverse breadth-first search visits all 64 positions in increasing
  // distance. The first incoming edge is a shortest legal move back to zero.
  if (!tables.has(index)) {
    const hints = new Int8Array(64).fill(-1)
    const queue = [[0, 0, 0]]
    for (const pos of queue) {
      for (let d = 0; d < 3; d++) {
        const prev = shift(index, pos.slice(), d, -1)
        const id = code(prev)
        if (id && hints[id] === -1) {
          hints[id] = d
          queue.push(prev)
        }
      }
    }
    tables.set(index, hints)
  }
  return tables.get(index)[code(state)]
}
export function relayInfo(index, state) {
  const lit = state.filter((v) => v === 0).length
  return {
    labels: state.map((v, i) => letters[i] + ' · ' + directions[v]),
    detail:
      lit === 3
        ? '3/3 locked. Signal restored.'
        : lit + '/3 locked. Point all three up. ' + gearsets[index].rule,
  }
}
