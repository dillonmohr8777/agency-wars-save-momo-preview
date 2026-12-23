import * as T from '../vendor/three.js'
import { random } from './city.js'
import { sun, texture, finish } from './surfaces.js'
import { marketNames } from './market.js'

// Every block uses the same atlas. Street names follow the fictional 17 by 17 grid,
// so crossing a district or switching to night never repaints the neighborhood.
const shops = [
  ['DOUGH & CO.', 'MOMENTUM', 'NADIA’S', 'VINYL CLUB', 'RAFI’S', 'COFFEE', 'WMOM 88.8', 'IRON LIBERTY'],
  ['BACKLINK', 'WALKING TOURS', 'KETTLE PRESS', 'BISTRO', 'BRASS KEY', 'SQUARE', 'BOOKS', 'LIBERTY'],
  ['NINTH ST.', 'ANGELO’S', 'FRESH ICE', 'BALLPARK', 'KINGS YARD', 'SOUTHSIDE', 'GELATO', 'DINER'],
  ['CROWNLINE', 'GALLERY', 'Q4', 'NEXT SLIDE', 'BLAZER BARN', 'QUARTERLY', 'CROWNE', 'EXCHANGE'],
  ['CARGO', 'DRY DOCK', 'COLD STORAGE', 'WAREHOUSE', 'PIER 04', 'PORT OFFICE', 'GATE 12', 'SHIPYARD'],
]
const streets = [
  'Fairmount Ave',
  'Girard Ave',
  'Poplar St',
  'Spring Garden',
  'Race St',
  'Arch St',
  'Market St',
  'Chestnut St',
  'Walnut St',
  'Locust St',
  'Spruce St',
  'Pine St',
  'South St',
  'Bainbridge St',
  'Washington Ave',
  'Reed St',
  'Pier Rd',
  '20th St',
  '19th St',
  '18th St',
  '17th St',
  '16th St',
  '15th St',
  'Broad St',
  '13th St',
  '12th St',
  '11th St',
  '10th St',
  '9th St',
  '8th St',
  '7th St',
  '6th St',
  '5th St',
  'Front St',
]
const paints = ['#803a25', '#134c69', '#295341', '#174151', '#913533', '#40382e', '#1d4845', '#21324b']
const dim = 2048
// UV margins keep adjacent art out of the trilinear filter at street distance.
const rect = (x, y, w, h, margin = 2) => [
  (x + margin) / dim,
  1 - (y + h - margin) / dim,
  (x + w - margin) / dim,
  1 - (y + margin) / dim,
]
export const walls = [],
  windows = [],
  lettering = [],
  blades = [],
  blooms = []
export const hatch = rect(864, 1936, 112, 112)
for (let i = 0; i < 8; i++) {
  const x = (i % 4) * 512,
    y = i < 4 ? 0 : 736
  walls.push(rect(x, y, 512, 416, 4))
  windows.push(rect(x, y + 416, 512, 320, 4))
}
function storefronts(c, image, lower) {
  const w = image.width / 4
  const y = lower ? 736 : 0,
    split = image.height * (lower ? 0.676 : 0.57)
  for (let col = 0; col < 4; col++) {
    c.drawImage(image, w * col + 1, 0, w - 2, split, 512 * col, y, 512, 416)
    c.drawImage(image, w * col + 1, split, w - 2, image.height - split, 512 * col, y + 416, 512, 320)
  }
}
function signs(c) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const [z, row] of shops.entries()) {
    row.forEach((name, i) => {
      const x = i * 256,
        y = 1472 + z * 64
      lettering[z * 8 + i] = rect(x, y, 256, 64)
      c.fillStyle = paints[(i + z * 3) % 8]
      c.fillRect(x, y, 256, 64)
      c.strokeStyle = '#f6bf73'
      c.lineWidth = 1.75
      c.strokeRect(x + 7, y + 6, 242, 52)
      c.font = i % 3 === 0 ? 'bold 35px Georgia, serif' : '800 36px Label, sans-serif'
      c.fillStyle = '#fff4cf'
      c.fillText(name, x + 128, y + 33, 222)
    })
  }
  streets.forEach((name, i) => {
    const x = (i % 12) * 170,
      y = 1792 + Math.floor(i / 12) * 48
    blades[i] = rect(x, y, 170, 48)
    c.fillStyle = '#0b514a'
    c.fillRect(x, y, 170, 48)
    c.strokeStyle = '#cee9df'
    c.lineWidth = 1.65
    c.strokeRect(x + 4, y + 4, 162, 40)
    c.fillStyle = '#fffef3'
    c.font = '800 31px Body, sans-serif'
    c.fillText(name, x + 85, y + 25, 146)
  })
}
function garden(c) {
  const r = random(808)
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(i * 288, 1936)
    blooms[i] = rect(i * 288, 1936, 288, 112, 3)
    c.beginPath()
    c.rect(2, 2, 284, 109)
    c.clip()
    const tint = ['#1c372a', '#2c5c3a', '#658442', '#7a9d46', '#b5bf69']
    for (let j = 0; j < 570; j++) {
      const x = 14 + r() * 260,
        y = 23 + r() * 85 + 6 * Math.sin(x * 0.07 + i)
      c.fillStyle = tint[Math.min(4, Math.floor((106 - y) / 32 + r() * 2))]
      c.beginPath()
      c.ellipse(x, y, 3 + r() * 4, 5 + r() * 12, r() * 3, 0, 2 * Math.PI)
      c.fill()
    }
    for (let j = 0; j < 29; j++) {
      const x = 12 + r() * 260,
        y = 16 + r() * 58
      c.fillStyle = ['#fed77c', '#f86936', '#fff0d3'][i]
      for (let k = 0; k < 5; k++) {
        c.beginPath()
        c.arc(x + Math.sin(k * 1.257) * 4, y + Math.cos(k * 1.257) * 4, 2.9, 0, Math.PI * 2)
        c.fill()
      }
      c.fillStyle = '#ec9a25'
      c.fillRect(x - 2, y - 2, 4, 4)
    }
    c.restore()
  }
  c.save()
  c.translate(920, 1992)
  c.lineWidth = 2
  for (const radius of [51, 48, 43, 35, 25, 21, 14]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.strokeStyle = '#4c4842'
    c.fillStyle = radius % 2 ? '#282a2e' : '#675849'
    c.fill()
    c.stroke()
  }
  for (let i = 0; i < 18; i++) {
    c.rotate(Math.PI / 9)
    c.fillStyle = '#605b50'
    c.fillRect(-2, 26, 4, 8)
    c.fillStyle = '#10191d'
    c.fillRect(-2, 37, 4, 5)
  }
  c.restore()
}

export function shopfrontMaterial(art) {
  const sheet = document.createElement('canvas')
  // The atlas is laid out on a 2048 grid and drawn at twice that when the sharp art is loaded.
  const k = finish.fine ? 2 : 1
  sheet.width = sheet.height = dim * k
  const c = sheet.getContext('2d')
  c.scale(k, k)
  c.imageSmoothingQuality = 'high'
  storefronts(c, art, false)
  c.drawImage(sheet, 0, 0, dim * k, 736 * k, 0, 736, dim, 736)
  signs(c)
  garden(c)
  printworks(c)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = finish.fine ? 8 : 4
  const mat = new T.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42 })
  mat.userData.rows = texture('rowhomes')
  mat.onBeforeCompile = (s) => {
    s.uniforms.daylight = sun
    s.fragmentShader =
      'uniform float daylight;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      // Amber lamps stay lit behind the glazing. Grazing angles reflect blue sky.
      vec3 paint = diffuseColor.rgb;
      float dusk = 1.0 - daylight;
      float shop = step(.28125,vMapUv.y) *
                   step(.203,mod(1.-vMapUv.y,.359375));
      float plaque = step(.0547,vMapUv.y) * (1.-step(.28125,vMapUv.y));
      float pane = smoothstep(.075,.32,paint.r) * smoothstep(.055,.23,paint.r-paint.b);
      float facing = clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float sheen = pow(1.-facing,3.) * shop;
      outgoingLight *= mix(vec3(1.06,1.03,1.),vec3(.37,.56,.88),dusk);
      outgoingLight += vec3(.022,.045,.061)*sheen*(1.-.72*dusk);
      outgoingLight += paint*pane*(.14 + .45*shop + dusk*(.25+.55*shop));
      outgoingLight += paint*(.23+.56*dusk)*plaque;
      #include <opaque_fragment>
      `,
      )
  }
  return mat
}

export function finishRowhomes(material) {
  const image = material.userData.rows?.image
  if (image) {
    storefronts(material.map.image.getContext('2d'), image, true)
    material.map.needsUpdate = true
    delete material.userData.rows
  }
}

export const marketSign = [rect(988, 1936, 408, 112)]
export const openSigns = [rect(1700, 1888, 170, 48), rect(1870, 1888, 170, 48)]
export const districtBanner = rect(1400, 1936, 80, 112)
function printworks(c) {
  c.save()
  c.translate(988, 1936)
  c.fillStyle = '#153e48'
  c.fillRect(0, 0, 408, 112)
  c.strokeStyle = '#ffd68e'
  c.lineWidth = 2
  c.strokeRect(6, 6, 396, 100)
  c.fillStyle = '#ffefd3'
  c.font = 'bold 42px Georgia, serif'
  c.fillText('Common Thread', 204, 43, 360)
  c.fillStyle = '#ffb667'
  c.font = '800 20px Label, sans-serif'
  c.fillText('P R I N T    S H O P', 204, 82)
  c.fillRect(32, 80, 65, 2)
  c.fillRect(311, 80, 65, 2)
  c.translate(412, 0)
  c.fillStyle = '#b84225'
  c.fillRect(0, 0, 80, 112)
  c.fillStyle = '#ffc557'
  c.beginPath()
  c.arc(40, 39, 24, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#183446'
  for (const [x, w, y] of [
    [0, 19, 47],
    [15, 12, 34],
    [23, 17, 42],
    [42, 9, 30],
    [51, 15, 54],
    [65, 16, 41],
  ])
    c.fillRect(x, y, w, 95 - y)
  c.fillRect(0, 61, 80, 51)
  c.font = '800 16px Label, sans-serif'
  c.fillStyle = '#fff4cc'
  c.fillText('BRICKSIDE', 40, 77, 68)
  c.fillStyle = '#ffc557'
  c.fillRect(13, 92, 54, 2)
  c.restore()
  for (const [i, name] of ['NIGHT KIOSK', 'OPEN'].entries()) {
    const x = 1700 + i * 170
    c.fillStyle = i ? '#113427' : '#2d2137'
    c.fillRect(x, 1888, 170, 48)
    c.fillStyle = i ? '#8efbd2' : '#ffcb72'
    c.font = '800 33px Label, sans-serif'
    c.fillText(name, x + 85, 1913, 154)
  }
  for (const [i, name] of marketNames.slice(1).entries()) {
    const x = 1490 + (i % 2) * 275,
      y = 1936 + Math.floor(i / 2) * 56
    marketSign[i + 1] = rect(x, y, 275, 56)
    c.fillStyle = ['#862f26', '#1b3e58', '#222531', '#064545'][i]
    c.fillRect(x, y, 275, 56)
    c.fillStyle = '#ffdda5'
    c.font = '800 30px Label, sans-serif'
    c.fillText(name.toUpperCase(), x + 137, y + 29, 254)
  }
}
