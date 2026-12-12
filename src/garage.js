import * as T from '../vendor/three.js'
import { createMomo } from './momo.js'

const $ = (id) => document.getElementById(id)
const poses = {
  Happy: 'Drag Momo to turn him. Tap a move to change his expression.',
  Walk: 'Watch the antenna follow each step as his arms balance the run.',
  Flight: 'Those twin engines carry Momo over Market Street. Drag to see them in action.',
  Ability: 'His visor and chest light up with the pulse. Use J in Momo’s escape stages.',
  Worried: 'A dropped signal tilts his antenna and changes his eyes.',
  Sleep: 'Standby mode. Even a robot needs a recharge.',
}

// A tiny local light probe gives the painted shell a broad key reflection and
// warm edge without fetching the street renderer’s high-resolution HDRI.
function lightbox() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const c = canvas.getContext('2d')
  const sky = c.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, '#ddecfd')
  sky.addColorStop(0.55, '#294772')
  sky.addColorStop(1, '#0f1729')
  c.fillStyle = sky
  c.fillRect(0, 0, 256, 128)
  c.fillStyle = '#fff4dc'
  c.fillRect(6, 27, 34, 29)
  c.fillRect(123, 33, 14, 37)
  c.fillStyle = '#dcfcff'
  c.fillRect(187, 22, 42, 19)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.mapping = T.EquirectangularReflectionMapping
  return t
}

function launchPad(scene) {
  const pad = new T.Mesh(
    new T.CylinderGeometry(0.426, 0.431, 0.039, 96),
    new T.MeshStandardMaterial({ color: 0x233d58, metalness: 0.54, roughness: 0.48 }),
  )
  pad.position.y = -0.02
  scene.add(pad)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.translate(256, 256)
  for (const [r, color, weight] of [
    [252, '#88d7ee', 3],
    [215, '#4687a5', 1],
    [183, '#315f7b', 1],
  ]) {
    c.strokeStyle = color
    c.lineWidth = weight
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 72; i++) {
    c.fillStyle = i % 9 === 0 ? '#ffb840' : '#80b3cb'
    c.fillRect(i % 9 === 0 ? -4 : -1, 224, i % 9 === 0 ? 8 : 2, i % 9 === 0 ? 17 : 7)
    c.rotate(Math.PI / 36)
  }
  // Soft, stationary ambient occlusion beneath the rotating figure.
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, 210)
  shade.addColorStop(0, '#020612ef')
  shade.addColorStop(0.5, '#020612b0')
  shade.addColorStop(1, '#02061200')
  c.fillStyle = shade
  c.fillRect(-211, -211, 422, 422)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const face = new T.Mesh(
    new T.PlaneGeometry(0.85, 0.85),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  )
  face.position.y = 0.001
  face.rotation.x = -Math.PI / 2
  scene.add(face)
  return face
}

function garage() {
  const canvas = document.querySelector('canvas')
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.02, 20)
  const bot = createMomo()
  scene.environment = lightbox()
  scene.environmentIntensity = 0.52
  scene.add(bot.root, new T.HemisphereLight(0xf8fbff, 0x7c95ca, 1.12))
  function light(x, y, z, color, power) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(-2, 4, 3, 0xfff7e8, 1.9)
  light(2, 1, -2, 0x71d9ff, 3.8)
  light(-3, 1, -2, 0xff8f51, 3.3)
  light(2, 0.2, 2, 0x8ebfff, 0.44)
  const pad = launchPad(scene)
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  let pose = 'Happy',
    yaw = -0.31,
    angle = yaw,
    down = null,
    paused = reduced.matches
  let elapsed = 0,
    prev = 0,
    frame = 0,
    air = 0

  function draw() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function size() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    gl.setPixelRatio(Math.min(devicePixelRatio, 2))
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    draw()
  }
  function pause() {
    $('pause').textContent = paused ? 'Play motion' : 'Pause motion'
    prev = 0
    draw()
  }
  $('pause').onclick = () => {
    paused = !paused
    pause()
  }
  reduced.addEventListener('change', () => {
    paused = reduced.matches
    pause()
  })
  function turn(a) {
    // Take the shortest path home even after many complete spins.
    angle = yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))
    draw()
  }
  $('left').onclick = () => turn(angle - Math.PI / 3)
  $('right').onclick = () => turn(angle + Math.PI / 3)
  $('center').onclick = () => turn(0)
  for (const btn of document.querySelectorAll('[data-act]')) {
    btn.onclick = () => {
      pose = btn.dataset.act
      elapsed = 0
      for (const b of document.querySelectorAll('[data-act]'))
        b.setAttribute('aria-pressed', String(btn === b))
      $('note').textContent = poses[pose]
      if (pose === 'Flight') turn(2.68)
      else if (pose === 'Happy' || pose === 'Ability' || pose === 'Worried') turn(-0.23)
      bot.show({ x: 0, z: 0 }, 0, 'Idle')
      if (paused) {
        // Present the pulse and stride at a readable keyframe without autoplay.
        const steps = pose === 'Ability' ? 6 : pose === 'Walk' ? 3 : 0
        for (let i = 0; i < steps; i++) bot.show({ x: 0, z: 0 }, 0.073, pose)
        elapsed = steps * 0.073
      }
      draw()
    }
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    down = [e.pointerId, e.clientX, angle]
  }
  canvas.onpointermove = (e) => {
    if (down && e.pointerId === down[0]) {
      angle = down[2] + (e.clientX - down[1]) * 0.014
      draw()
    }
  }
  canvas.onlostpointercapture = () => (down = null)
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home') {
      e.preventDefault()
      turn(e.key === 'Home' ? 0 : angle + (e.key === 'ArrowLeft' ? -0.4 : 0.4))
    }
  }
  function render(ms) {
    frame = 0
    const dt = paused || !prev ? 0 : Math.min(0.08, Math.max(0, (ms - prev) / 1000))
    prev = ms
    const ease = paused ? 1 : 1 - Math.exp(-dt * 15)
    yaw += (angle - yaw) * ease
    air += (Number(pose === 'Flight') - air) * ease
    elapsed += dt
    if (pose === 'Ability' && elapsed > 1.15) {
      bot.show({ x: 0, z: 0 }, 0, 'Idle')
      elapsed = 0
    }
    // Leave room above the beacon during lift-off, even on short screens.
    camera.position.set(0, 0.84 + air * 0.08, Math.max(2.49 + air * 0.25, 1.92 / camera.aspect))
    camera.lookAt(0, 0.478 + air * 0.079, 0)
    pad.rotation.z = yaw
    bot.show({ x: 0, z: 0, yaw: Math.PI - yaw }, dt, pose, 1, 0.004 + air * 0.047)
    gl.render(scene, camera)
    document.body.classList.add('loaded')
    if (!paused) draw()
  }
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame)
    frame = 0
    document.body.classList.remove('loaded')
    $('status').textContent = 'Restoring Momo’s display…'
  })
  canvas.addEventListener('webglcontextrestored', size)
  new ResizeObserver(size).observe(canvas)
  pause()
  size()
}
try {
  garage()
} catch {
  $('status').textContent = 'Turn on WebGL to inspect the model.'
}
