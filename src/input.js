const bindings = {
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  Space: 'jump',
  KeyJ: 'hit',
  KeyK: 'heavy',
  KeyL: 'guard',
  KeyH: 'special',
  KeyF: 'special',
  KeyE: 'action',
  KeyQ: 'lookL',
  KeyR: 'reset',
  KeyC: 'lookR',
  KeyX: 'dodge',
  KeyV: 'crew',
  KeyM: 'map',
  KeyG: 'lift',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'confirm',
  Digit1: 'one',
  Digit2: 'two',
  Digit3: 'three',
}
const lanes = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }
export const labels = ['D', 'F', 'J', 'K'],
  padLabels = ['X', 'A', 'Y', 'B']
export class Input {
  pads = []
  keys = {}
  thumb = { x: 0, z: 0 }
  fingers = new Map()
  touch = matchMedia('(pointer:coarse)').matches
  pad = false
  constructor(onPress, onClear) {
    this.press = onPress
    addEventListener('keydown', (e) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.code === 'Tab' ||
        ['INPUT', 'SELECT'].includes(e.target.tagName)
      )
        return
      const b = bindings[e.code]
      if (b) {
        e.preventDefault()
        this.pad = false
        if (e.repeat) return
        this.keys[e.code] = b
        onPress(b, lanes[e.code])
      }
    })
    addEventListener('keyup', (e) => delete this.keys[e.code])
    addEventListener('blur', () => {
      this.clear()
      onClear()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clear()
        onClear()
      }
    })
    const stick = document.querySelector('#stick')
    this.stick = stick
    const move = (e) => {
      const b = stick.getBoundingClientRect(),
        x = e.clientX - b.x - b.width / 2,
        z = e.clientY - b.y - b.height / 2
      const size = b.width * 0.34,
        r = Math.max(size, Math.hypot(x, z))
      this.thumb = { x: x / r, z: z / r }
      stick.firstElementChild.style.transform = 'translate(' + (x / r) * size + 'px,' + (z / r) * size + 'px)'
    }
    stick.onpointerdown = (e) => {
      stick.setPointerCapture(e.pointerId)
      this.finger = e.pointerId
      move(e)
    }
    stick.onpointermove = (e) => {
      if (e.pointerId === this.finger) move(e)
    }
    stick.onlostpointercapture = () => this.zero()
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.touch = true
      const button = e.target.closest('[data-hold]')
      if (!button) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      this.fingers.set(e.pointerId, button.dataset.hold)
      button.classList.add('pressed')
      onPress(button.dataset.hold)
    })
    document.addEventListener('lostpointercapture', (e) => {
      this.fingers.delete(e.pointerId)
      e.target.classList?.remove('pressed')
    })
  }
  zero() {
    this.thumb = { x: 0, z: 0 }
    this.finger = null
    this.stick.firstElementChild.style.transform = ''
  }
  clear() {
    this.keys = {}
    this.fingers.clear()
    this.zero()
  }
  read(car = false) {
    const held = new Set([...Object.values(this.keys), ...this.fingers.values()])
    const down = (v) => +held.has(v)
    const gp = Array.from(navigator.getGamepads?.() || []).find(Boolean)
    let x = this.thumb.x,
      z = this.thumb.z,
      turn = 0
    if (gp) {
      const axis = (i) => (Math.abs(gp.axes[i] || 0) > 0.16 ? gp.axes[i] : 0)
      const pressed = (i) => !!gp.buttons[i]?.pressed
      const keys = [
        'jump',
        'dodge',
        'hit',
        'heavy',
        'action',
        'guard',
        'brake',
        'special',
        'map',
        'pause',
        'run',
        'view',
        'up',
        'down',
        'left',
        'right',
      ]
      const buttons = keys.map((_, i) => pressed(i))
      const vertical = Math.abs(axis(1)) >= Math.abs(axis(0))
      buttons.push(
        vertical && axis(1) < -0.65,
        vertical && axis(1) > 0.65,
        !vertical && axis(0) < -0.65,
        !vertical && axis(0) > 0.65,
      )
      keys.push('up', 'down', 'left', 'right')
      for (let i = 0; i < buttons.length; i++)
        if (buttons[i]) {
          this.pad = true
          if (!this.pads[i]) this.press(keys[i], [1, 3, 0, 2][i], true)
          if (i < 16) held.add(keys[i])
        }
      this.pads = buttons
      if (axis(0) || axis(1)) {
        x = axis(0)
        z = axis(1)
        this.pad = true
      }
      turn = axis(2)
      if (pressed(0)) held.add('run')
      if (car) {
        if (pressed(6) || pressed(7)) z = (gp.buttons[6].value || 0) - (gp.buttons[7].value || 0)
        if (pressed(5)) held.add('special')
        else if (pressed(7)) held.delete('special')
        if (pressed(0)) held.add('guard')
        else held.delete('guard')
      }
    } else {
      this.pads = []
      this.pad = false
    }
    if (held.has('left') || held.has('right')) x = down('right') - down('left')
    if (held.has('up') || held.has('down')) z = down('down') - down('up')
    if (car && held.has('jump')) held.add('guard')
    return {
      ...Object.fromEntries([...held].map((v) => [v, true])),
      x,
      z,
      turn: turn + down('lookR') - down('lookL'),
    }
  }
}
