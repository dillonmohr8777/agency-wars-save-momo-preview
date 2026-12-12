import * as T from '../vendor/three.js'
import { random } from './city.js'
import { texture } from './surfaces.js'
import { isBattle } from './game.js'
import { bloomTexture } from './harbor.js'

const sets = {
  bakery: ['Dough & Co.', '#ffc969', '#f75738', 'bakery-counter bakery-shelf planter streetlight'],
  market: ['Nadia’s Market', '#ff9e42', '#4bf4ce', 'bakery-shelf planter sponsor-booth crowd-barrier'],
  garage: ['Rafi’s Garage', '#fdb638', '#f25335', 'loading-dock equipment-locker gear-crate'],
  gym: ['Iron Liberty', '#ed473b', '#76e2fb', 'standings-frame equipment-locker crowd-barrier'],
  studio: ['Hype House', '#fe5484', '#57cffa', 'sponsor-booth relay-rack crowd-barrier'],
  festival: ['Block party', '#ff973e', '#7ee9d8', 'sponsor-booth crowd-barrier planter'],
  signal: ['88.8 WMOM', '#51ead4', '#ffb64d', 'relay-rack phone-bank terminal-kiosk'],
  diner: ['Backlink Bistro', '#54cfb0', '#edac4a', 'bakery-counter planter streetlight'],
  glass: ['Liberty Square', '#42f7ec', '#4498ff', 'terminal-kiosk planter standings-frame'],
  stadium: ['South Stand', '#ffc540', '#ed453a', 'standings-frame crowd-barrier sponsor-booth'],
  salvage: ['Kings Yard', '#ff9f2c', '#f06129', 'gear-crate equipment-locker loading-dock'],
  gala: ['The Gallery', '#f8de8a', '#ad92e9', 'planter crowd-barrier terminal-kiosk'],
  summit: ['Q4 Summit', '#9d7cff', '#f687ac', 'workstation-desk office-desk terminal-kiosk'],
  offices: ['Momentum HQ', '#62e3fb', '#ff843d', 'office-desk workstation-desk planter'],
  pier: ['Pier 04', '#63fcf8', '#ef9334', 'dock-gate gear-crate loading-dock'],
  tower: ['Cold Storage', '#3dbafa', '#60ffe7', 'relay-rack terminal-kiosk equipment-locker'],
  crane: ['The Gantry', '#feb640', '#50ddfb', 'gear-crate crowd-barrier dock-gate'],
  home: [
    'Small Business Saturday',
    '#ffb64d',
    '#70e5d0',
    'sponsor-booth planter bakery-counter crowd-barrier',
  ],
}
const chapters = [
  'bakery',
  'garage',
  'signal',
  'market',
  'studio',
  'market',
  'festival',
  'gym',
  'garage',
  'studio',
  'festival',
  'festival',
  'garage',
  'tower',
  'glass',
  'diner',
  'diner',
  'signal',
  'glass',
  'salvage',
  'market',
  'tower',
  'stadium',
  'salvage',
  'market',
  'signal',
  'gala',
  'tower',
  'summit',
  'glass',
  'gala',
  'garage',
  'summit',
  'tower',
  'summit',
  'signal',
  'garage',
  'market',
  'offices',
  'pier',
  'tower',
  'pier',
  'crane',
  'home',
]
const box = new T.BoxGeometry()
const wall = new T.PlaneGeometry()
const steel = new T.MeshStandardMaterial({ roughness: 0.74, metalness: 0.12 })
const lit = new T.MeshBasicMaterial()
const props = new Map()
export function venue(s) {
  if (s.walls) return 'tower'
  if (!isBattle(s.k) && s.k !== 'C') return null
  if (s.job.id === 43) return s.step < 4 ? 'pier' : s.step < 6 ? 'tower' : 'crane'
  if (s.job.id === 1 && s.k === 'K') return 'market'
  if (s.job.id === 42 && s.k === 'H') return 'tower'
  if (s.job.id >= 100)
    return s.k === 'Y'
      ? ['studio', 'glass', 'salvage', 'summit', 'crane'][s.zone]
      : ['gym', 'diner', 'stadium', 'gala', 'pier'][s.zone]
  return chapters[s.job.id - 1]
}
export function venueArt(s) {
  return sets[venue(s)]?.[3].split(' ') || []
}
function prop(name, assets) {
  if (!props.has(name)) {
    const g = assets.get(name).value.scene
    g.updateMatrixWorld(true)
    const pieces = []
    g.traverse((m) => {
      if (!m.isMesh) return
      const part = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      part.applyMatrix4(m.matrixWorld)
      for (const key of Object.keys(part.attributes))
        if (key !== 'position' && key !== 'normal') part.deleteAttribute(key)
      if (!part.attributes.normal) part.computeVertexNormals()
      const rgb = [],
        c = m.material.color
      for (let i = 0; i < part.attributes.position.count; i++) rgb.push(c.r, c.g, c.b)
      part.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      pieces.push(part)
    })
    props.set(
      name,
      new T.Mesh(
        T.mergeGeometries(pieces),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      ),
    )
    pieces.forEach((p) => p.dispose())
  }
  return props.get(name).clone()
}
// The laminated arena surface carries scuffs, printed tick marks and stitching in
// one texture. Close-up props can cast real shadows across the center graphic.
function court(c, accent) {
  const r = random(9814)
  const mat = c.createRadialGradient(512, 438, 64, 512, 512, 680)
  mat.addColorStop(0, '#466779')
  mat.addColorStop(0.65, '#29495b')
  mat.addColorStop(1, '#0e1e32')
  c.fillStyle = mat
  c.fillRect(0, 0, 1024, 1024)
  for (let y = 0; y < 1024; y += 64) {
    c.fillStyle = y % 128 ? '#accec707' : '#091b2b0d'
    c.fillRect(0, y, 1024, 64)
    c.fillStyle = '#0b212d5c'
    c.fillRect(0, y, 1024, 1)
    c.fillStyle = '#a4bfcb42'
    c.fillRect(0, y + 1, 1024, 1)
  }
  c.save()
  c.translate(512, 512)
  c.fillStyle = accent
  c.globalAlpha = 0.73
  for (let i = 0; i < 120; i++) {
    c.rotate(Math.PI / 60)
    c.fillRect(-2, 395, i % 5 === 0 ? 5 : 2, i % 5 === 0 ? 21 : 8)
  }
  c.restore()
  c.strokeStyle = '#c4e6ec20'
  c.lineWidth = 1
  for (let k = 0; k < 630; k++) {
    const x = r() * 1024,
      y = r() * 1024
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + 5 + r() * 25, y + r() * 10 - 5)
    c.stroke()
  }
}
function marquee(title, sub, accent, large) {
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = large ? 1024 : 256
  const c = cv.getContext('2d')
  c.fillStyle = '#0c1c2c'
  c.fillRect(0, 0, cv.width, cv.height)
  if (large) court(c, accent)
  c.strokeStyle = accent
  c.lineWidth = 10
  c.strokeRect(14, 14, 996, cv.height - 28)
  c.textAlign = 'center'
  if (large) {
    c.lineWidth = 7
    c.strokeRect(70, 70, 884, 884)
    c.lineWidth = 3
    for (const rad of [305, 336, 432]) {
      c.beginPath()
      c.arc(512, 512, rad, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = accent
    c.save()
    c.shadowColor = '#0a213c'
    c.shadowBlur = 4
    c.shadowOffsetY = 2
    c.font = '800 30px Label'
    c.fillText('A G E N C Y    W A R S', 512, 392)
    c.fillStyle = '#f1dfb6'
    c.font = '104px Title'
    c.fillText(title.toUpperCase(), 512, 553, 551)
    c.restore()
    c.fillStyle = '#e7dabe'
    c.font = '42px Label'
    c.fillText(sub.toUpperCase(), 512, 624, 466)
  } else {
    c.fillStyle = accent
    c.font = '48px Label'
    c.fillText(sub.toUpperCase(), 512, 73, 902)
    c.fillStyle = '#fff1cf'
    c.font = '119px Title'
    c.fillText(title.toUpperCase(), 512, 204, 915)
  }
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return large ? new T.MeshLambertMaterial({ map }) : new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}

export class Venue {
  constructor(s, assets) {
    this.group = new T.Group()
    this.owned = []
    this.batches = []
    this.halos = []
    this.spin = []
    this.key = venue(s)
    if (!this.key) return
    const type = this.key
    const [name, a, b] = sets[type]
    const randomize = random(s.seed)
    const r = this.group
    const blocks = [[], []]
    function slab(x, y, z, w, h, d, color, light = false, roll = 0, turn = 0) {
      const obj = new T.Object3D()
      obj.position.set(x, y, z)
      obj.scale.set(w, h, d)
      obj.rotation.set(0, turn, roll)
      obj.updateMatrix()
      blocks[+light].push([obj.matrix, new T.Color(color)])
    }
    const add = (item, x, z, y = 0, scale = 1, yaw = 0) => {
      const m = prop(item, assets)
      m.position.set(x, y, z)
      m.rotation.y = yaw
      m.scale.setScalar(scale)
      m.castShadow = m.receiveShadow = true
      r.add(m)
    }
    const sign = (title, sub, color, x, y, z, w, rot = 0, floor = false) => {
      const mat = marquee(title, sub, color, floor)
      const m = new T.Mesh(wall, mat)
      m.position.set(x, y, z)
      m.scale.set(w, floor ? w : w * 0.25, 1)
      if (floor) {
        m.rotation.x = -Math.PI / 2
        m.receiveShadow = true
      } else m.rotation.y = rot
      this.owned.push(mat)
      r.add(m)
      return m
    }
    const glow = (x, y, z, color, size) => {
      const mat = new T.SpriteMaterial({
        color,
        map: bloomTexture(),
        opacity: 0.67,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
      const m = new T.Sprite(mat)
      m.position.set(x, y, z)
      m.scale.setScalar(size)
      this.owned.push(mat)
      this.halos.push(m)
      r.add(m)
    }
    if (s.walls) {
      for (let i = 0; i <= 16; i++) {
        const axis = i * 5
        if (i % 2 === 0) {
          for (const x of [-2, 82]) {
            add('relay-rack', x, axis, 0.1, 1.72, Math.PI / 2)
            slab(x, 3.3, axis, 0.28, 0.12, 4, a, true)
          }
          add('equipment-locker', axis, -1, 0, 1.3)
          add('terminal-kiosk', axis, 81, 0, 1.4, Math.PI)
        }
      }
      for (let z = 1; z < 16; z++)
        for (let x = 1; x < 16; x++)
          if (s.walls[z][x] && randomize() < 0.46) {
            slab(5 * x, 2.19, 5 * z, 3.7, 0.18, 3.65, '#253f5c')
            for (let n = -3; n < 4; n++)
              slab(5 * x, 2.29, 5 * z + n * 0.46, 3.38, 0.075, 0.17, n === 0 ? b : '#0a1c35', n === 0)
          }
    } else {
      r.position.set(s.origin.x, 0, s.origin.z)
      const stripe = s.boss ? 'FINAL CALL   /   ' + s.boss : s.job.name
      const indoor = ['gym', 'studio', 'gala', 'summit', 'offices', 'tower'].includes(type)
      const port = ['pier', 'crane', 'salvage'].includes(type)
      const band = ['studio', 'stadium', 'festival', 'home', 'summit', 'signal'].includes(type)
      const barrier = isBattle(s.k)
      this.private = barrier && (indoor || port || band)
      if (this.private) {
        slab(0, -0.35, 0, 98, 0.35, 98, '#19263c')
        for (let i = 0; i < 28; i++) {
          const angle = (i / 28) * 2 * Math.PI
          const x = 34 * Math.sin(angle),
            z = 34 * Math.cos(angle),
            h = 4 + randomize() * 26
          slab(x, h * 0.5 - 2, z, 6, h, 5, '#1c3852')
          for (let y = 1; y < h - 2; y += 1.8)
            slab(x, y, z + 2.51, 4.4, 0.32, 0.1, randomize() > 0.7 ? '#f7a441' : '#467697', true)
        }
      }
      if (indoor || port || band) {
        const floor = sign(name, s.boss || 'Philadelphia', a, 0, 0.011, 0, 20.6, 0, true)
        floor.material.color.setScalar(indoor ? 0.94 : 0.84)
        slab(0, -0.115, 0, 27, 0.226, 27, '#24354a')
        for (const dir of [-1, 1]) {
          slab(10.42 * dir, 0.029, 0, 0.08, 0.03, 20.7, a, true)
          slab(0, 0.028, 10.42 * dir, 20.7, 0.03, 0.08, a, true)
        }
      }
      if (barrier)
        for (let i = -5; i <= 5; i++) {
          const x = 1.92 * i
          for (const z of [-10.65, 10.65])
            slab(x, 0.145, z, 1.6, 0.12, 0.16, i % 2 ? b : '#233046', !!(i % 2))
          for (const u of [-10.65, 10.65])
            slab(u, 0.145, x, 0.16, 0.12, 1.6, i % 2 ? b : '#233046', !!(i % 2))
        }
      if (indoor) {
        // Steel kickboards, perimeter lamps and ribbed panels on all three walls.
        // The south wall stays open for the player camera.
        for (const d of [-1, 1]) {
          slab(12.83 * d, 0.36, -5.9, 0.22, 0.72, 14.2, '#122b40')
          slab(12.72 * d, 0.72, -5.9, 0.06, 0.051, 14.2, '#b6aa95')
          for (let k = 0; k < 7; k++) {
            const z = -2 * k - 0.91
            slab(d * 12.91, 1.55, z, 0.12, 1.44, 1.46, '#13243d')
            for (let h = 0; h < 6; h++) slab(d * 12.82, 1.03 + h * 0.19, z, 0.095, 0.062, 1.26, '#536573')
            slab(d * 12.8, 2.38, z, 0.12, 0.081, 1.33, '#ffe2a1', true)
          }
        }
        slab(0, 0.33, -12.13, 26.2, 0.66, 0.3, '#0e2638')
        slab(0, 0.68, -11.99, 26.2, 0.07, 0.05, '#b6aa95')
        for (let i = -6; i <= 6; i++) {
          slab(2 * i, 1.34, -12.14, 1.5, 1.13, 0.16, '#1c2d45')
          slab(2 * i, 1.99, -12.08, 1.34, 0.064, 0.13, '#f8dba9', true)
        }
        slab(0, 4.56, -13, 30, 9.5, 0.52, '#152238')
        for (const d of [-1, 1]) {
          slab(d * 13.5, 4, -6, 0.55, 9.2, 15, '#1d3846')
          for (let i = 0; i < 7; i++) {
            slab(d * 13.1, 4, -i * 2, 0.12, 7.2, 0.09, i % 2 ? b : a, true)
            slab(d * 13.04, 4, -i * 2 - 0.9, 0.16, 5.5, 1.54, '#2c465c')
          }
        }
        for (let i = -6; i <= 6; i++) {
          slab(i * 2, 3.42, -12.42, 1.52, 6.6, 0.35, '#263c52')
          slab(i * 2, 3.5, -12.21, 0.065, 6.05, 0.035, a, true)
        }
        for (const y of [3.5, 7.65]) slab(0, y, -12, 26, 0.1, 0.12, b, true)
      }
      if (!indoor && !port) {
        slab(0, 2.36, -13.2, 12.7, 4.68, 0.76, '#083444')
        // A pair of deep display bays behind the playable counter; crop the
        // existing rowhouse art, keeping its cached texture across venue changes.
        const tile = type === 'bakery' ? 0 : type === 'market' ? 1 : type === 'diner' ? 2 : 3
        const geo = new T.PlaneGeometry(5.57, 3.36)
        const uv = geo.attributes.uv
        for (let k = 0; k < uv.count; k++)
          uv.setXY(k, 0.25 * tile + 0.004 + uv.getX(k) * 0.242, 0.005 + uv.getY(k) * 0.31)
        const backdrop = new T.MeshBasicMaterial({ map: texture('rowhomes') })
        this.owned.push(geo, backdrop)
        this.windowPaint = backdrop
        for (const dir of [-1, 1]) {
          const inset = new T.Mesh(geo, backdrop)
          inset.position.set(dir * 2.86, 1.8, -12.78)
          r.add(inset)
          for (const offset of [-2.83, -0.95, 0.95, 2.83]) {
            slab(dir * 2.86 + offset, 1.78, -12.63, 0.083, 3.5, 0.18, '#18313a')
          }
          slab(dir * 2.86, 0.22, -12.54, 5.72, 0.44, 0.41, '#1a3340')
          slab(dir * 2.86, 2.64, -12.62, 5.68, 0.085, 0.19, '#192e3c')
          slab(dir * 2.86, 2.82, -12.57, 5.68, 0.048, 0.12, '#ffc179', true)
          for (const y of [0.17, 0.75]) slab(dir * 2.86, y, -10.98, 3.61, 0.062, 0.15, '#875434')
        }
        for (let j = 0; j < 30; j++) slab(j * 0.42 - 6, 3.36, -11.95, 0.42, 0.23, 2.3, j % 2 ? a : '#ffebce')
        for (let j = 0; j < 30; j++) slab(j * 0.42 - 6, 3.13, -10.87, 0.42, 0.38, 0.17, j % 2 ? a : '#ffebce')
      }
      sign(name, stripe, a, 0, 4.97, -11.7, 10.95)
      for (const d of [-1, 1]) {
        slab(d * 5.59, 3.47, -11.86, 0.18, 6.98, 0.22, '#24344b')
        slab(d * 5.65, 4.8, -11.68, 0.072, 4.35, 0.06, b, true)
        glow(d * 5.63, 6.7, -11.61, b, 2.7)
        if (!indoor && !port && !band) {
          slab(d * 8.78, 2.8, -9.72, 0.12, 5.6, 0.12, '#172c42')
          slab(d * 8.78, 5.55, -9.72, 0.42, 0.12, 0.42, a, true)
          glow(d * 8.78, 5.6, -9.72, a, 2.9)
        }
      }
      if (port) {
        for (let i = -1; i <= 1; i++)
          for (let k = 0; k < (i === 0 ? 1 : 3); k++) {
            let x = 8.65 * i,
              z = -15 + k * 0.21,
              y = 1.5 + 3.05 * k
            slab(x, y, z, 8.5, 3, 3, ['#1b5877', '#9c3523', '#bf6b24'][(i + 2 + k) % 3])
            for (let j = -11; j <= 11; j++) slab(x + j * 0.34, y, z + 1.5, 0.07, 2.82, 0.1, '#24313e')
            slab(x, y - 1.38, z + 1.61, 8.5, 0.08, 0.1, a, true)
          }
        for (let i = 0; i < 3; i++) {
          const x = -10 + i * 10
          slab(x, 10, -18, 0.63, 20, 0.64, '#e6943a')
          slab(x, 20, -18, 12, 0.81, 0.64, '#f7a343')
          slab(x + 3, 15.8, -18, 0.05, 8, 0.05, '#213840')
          slab(x + 3, 12, -18, 1.17, 0.22, 0.44, b, true)
        }
      }
      if (band || s.boss) {
        for (const dir of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            const x = dir * (6.33 + i * 0.79)
            slab(x, 2.8, -11.55, 0.72, 5.6, 0.7, '#162039')
            for (let j = 0; j < 9; j++)
              slab(x, 0.38 + j * 0.58, -11.12, 0.56, 0.33, 0.065, j < 5 ? b : a, true)
          }
          for (let j = 0; j < 3; j++) {
            const m = new T.Mesh(
              new T.CylinderGeometry(0.08, 1.65, 7, 14, 1, true),
              new T.MeshBasicMaterial({
                color: j % 2 ? a : b,
                transparent: true,
                opacity: 0.084,
                blending: T.AdditiveBlending,
                side: T.DoubleSide,
                depthWrite: false,
              }),
            )
            m.position.set(dir * (2 + j * 2.68), 4.15, -9.3)
            m.rotation.x = -0.48
            r.add(m)
            this.spin.push(m)
            this.owned.push(m.material, m.geometry)
          }
        }
      }
      const items = venueArt(s)
      for (const dir of [-1, 1]) {
        add(items[0], dir * 2.78, -11.7, 0, 1, type === 'bakery' || type === 'diner' ? Math.PI : 0)
        add(items[1], dir * 8.65, -11.6, 0, 1)
        for (let j = 0; j < 3; j++) {
          const z = -8 + j * 4.9
          add(items[2], dir * 11.83, z, 0, 0.92, (-dir * Math.PI) / 2)
          if (port || type === 'garage') add(items[1], dir * 13.7, z - 1, 0, 1, (-dir * Math.PI) / 2)
        }
        if (items[3]) add(items[3], dir * 6.4, -10.79)
      }
      if (type === 'gym') {
        for (const dir of [-1, 1])
          for (let j = 0; j < 3; j++) {
            slab(11 * dir, 0.24 + j * 0.34, 0, 0.057, 0.048, 20, j === 1 ? '#fff0d8' : a, true)
            slab(0, 0.24 + j * 0.34, -10.75, 22, 0.048, 0.057, j === 1 ? '#fff0d8' : a, true)
          }
      }
    }
    for (const [i, items] of blocks.entries())
      if (items.length) {
        const mesh = new T.InstancedMesh(box, i ? lit : steel, items.length)
        items.forEach(([m, c], ix) => {
          mesh.setMatrixAt(ix, m)
          mesh.setColorAt(ix, c)
        })
        mesh.castShadow = mesh.receiveShadow = !i
        r.add(mesh)
        this.batches.push(mesh)
      }
  }
  animate(t) {
    this.spin.forEach((x, i) => (x.rotation.z = Math.sin(t * 0.91 + i) * 0.41))
    this.halos.forEach((x, i) => (x.material.opacity = 0.61 + Math.sin(t * 1.3 + i) * 0.12))
  }
  dispose() {
    this.group.removeFromParent()
    this.batches.forEach((b) => b.dispose())
    for (const m of this.owned) {
      if (m.map && m !== this.windowPaint && m.map !== bloomTexture()) m.map.dispose()
      m.dispose()
    }
  }
}
