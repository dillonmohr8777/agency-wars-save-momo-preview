import * as T from '../vendor/three.js'
import { Batch, joint, mesh, pi, half } from './under-depot.js'
import { random } from './city.js'

const steel = 0x233440,
  amber = 0xffb66b,
  lamp = 0xfff2cd

// Lit rooms sit behind dark mullions. Project the glass in metres so the
// spacing survives changes in tower height and the stepped crowns.
function skyline(parent, venue) {
  const b = new Batch(),
    caps = new Batch()
  const rng = random(2700 + venue)
  for (let i = 0; i < 76; i++) {
    const a = ((i + 0.13 * rng()) * pi * 2) / 76
    const d = 48 + Math.floor(rng() * 3) * 23 + rng() * 19
    const x = Math.sin(a) * d,
      z = -Math.cos(a) * d
    const w = 5 + rng() * 12,
      h = 1 + rng() * 19 + (rng() > 0.82 ? 8 : 0)
    const tint = [0x1c324c, 0x243d4f, 0x294b60, 0x263340, 0x182b44][i % 5]
    b.box(x, (h - 22) / 2, z, w, h + 22, w * 0.81, tint)
    if (i % 3 !== 0) b.box(x, h + 1.7, z, w * 0.79, 3.4, w * 0.68, tint)
    if (i % 4 === 1) {
      caps.box(x, h + 4.1, z, w * 0.63, 1.4, w * 0.53, steel)
      caps.light(x, h + 4.8, z, w * 0.64, 0.12, w * 0.54, venue === 1 ? 0x54f4de : amber)
      caps.box(x, h + 6.4, z, 0.15, 3.1, 0.15, steel)
      caps.light(x, h + 8, z, 0.25, 0.27, 0.25, 0xff614e)
    }
  }
  // A pair of faceted, lit towers and the tall broadcast mast.
  for (const d of [-1, 1]) {
    const x = d * 21,
      z = d > 0 ? -57 : -78
    const h = d > 0 ? 16.4 : 20.8
    b.box(x, (h - 21) / 2, z, 11, h + 21, 10, 0x213346)
    for (let i = 0; i < 4; i++) {
      const w = 10 - i * 2.15
      b.box(x, h + 1 + i * 1.7, z, w, 1.9, w, 0x1b394d)
      caps.light(x, h + 1.94 + i * 1.7, z, w + 0.08, 0.09, w + 0.08, d > 0 ? 0xffab59 : 0x7ae2ff)
    }
    caps.box(x, h + 10, z, 0.27, 6.6, 0.27, steel)
    caps.light(x, h + 13.45, z, 0.32, 0.25, 0.32, 0xff5037)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(b.coord[0], 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(b.rgb[0], 3))
  g.setIndex(b.idx[0])
  const m = new T.MeshBasicMaterial({ vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.dusk = { value: venue === 0 ? 1 : 0 }
    s.vertexShader =
      'varying vec3 tower;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      tower=vec3(position.x+position.z,position.y,abs(normal.y));
    `,
      )
    s.fragmentShader =
      'uniform float dusk; varying vec3 tower;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 cell=tower.xy*vec2(.83,.49);
      vec2 pixel=fwidth(cell);
      vec2 uv=abs(fract(cell)-.5);
      vec2 glass=1.-smoothstep(vec2(.305,.23)-pixel,vec2(.305,.23)+pixel,uv);
      vec3 q=fract(floor(cell).xyx*vec3(.103,.111,.123));
      q+=dot(q,q.yzx+33.33);
      float noise=fract((q.x+q.y)*q.z);
      float lit=step(.79+dusk*.09,noise);
      float mullion=smoothstep(.012,.05+pixel.x,abs(fract(cell.x)-.5));
      float band=smoothstep(.24,.42,abs(fract(cell.y)-.5));
      vec3 skylight=mix(vec3(.017,.063,.113),vec3(.24,.19,.149),dusk)*(.44+noise*.57);
      vec3 rooms=mix(vec3(.36,.74,.92),vec3(.91,.44,.121),step(.76,noise));
      outgoingLight=mix(outgoingLight*.77,mix(skylight,rooms,lit),glass.x*glass.y*(1.-tower.z)*(.46+.52*mullion));
      outgoingLight*=1.-.20*band;
      outgoingLight+=vec3(.046,.026,.012)*dusk*smoothstep(0.,24.,tower.y);
      #include <opaque_fragment>
    `,
      )
  }
  mesh(parent, g, m)
  caps.finish(parent)
}

// A steel lattice with riveted uprights. Its leading edge frames the passing
// train, with enough headroom below it for a clear view of the fighters.
function viaduct(parent) {
  const b = new Batch(),
    tr = new Batch()
  for (const z of [-26, -21.85]) {
    b.box(0, 6.91, z, 144, 0.97, 0.31, steel)
    for (const y of [6.39, 7.42]) b.box(0, y, z, 144, 0.11, 0.48, 0x985937)
    for (let x = -70; x < 72; x += 2.7) {
      b.box(x, 6.94, z, 0.12, 0.98, 0.39, 0x586776)
      b.box(x + 1.35, 6.94, z, 2.89, 0.077, 0.36, 0x445677, 0, 0, 0.34)
      b.light(x, 6.32, z + 0.15, 0.32, 0.13, 0.16, lamp)
    }
    for (let x = -57; x <= 58; x += 22.8) {
      b.box(x, -4.3, z, 0.81, 21.4, 0.78, steel)
      b.box(x, 4.85, z, 1.22, 3.0, 0.92, 0x485161)
      for (const d of [-1, 1]) {
        b.box(x + d * 1.67, 5.12, z, 4.21, 0.39, 0.6, steel, 0, 0, d * 0.72)
        b.box(x + d * 0.4, 2.23, z, 0.195, 7.9, 0.99, 0x87492d)
      }
    }
  }
  b.box(0, 7.15, -23.92, 144, 0.39, 4.12, steel)
  for (const z of [-24.7, -23.2]) b.box(0, 7.48, z, 144, 0.28, 0.13, 0x6b7278)
  b.finish(parent)
  const shoulders = new T.SphereGeometry(1, 8, 3, 0, pi * 2, 0, half)
  for (let n = -1; n <= 1; n++) {
    const x = n * 17.4
    tr.box(x, 0.41, 0, 17.32, 0.64, 2.45, steel)
    tr.box(x, 2, 0, 17.11, 2.8, 3.15, 0xddd4c3)
    tr.box(x, 3.47, 0, 16.88, 0.18, 2.98, 0x76777a)
    tr.box(x, 3.69, 0, 7, 0.36, 1.78, steel)
    tr.box(x, 1.12, 0, 17.18, 0.27, 3.21, 0x156089)
    tr.box(x, 1.38, 0, 17.19, 0.14, 3.22, 0xd74131)
    for (let k = -6; k <= 6; k++) {
      const u = x + 1.29 * k
      if (Math.abs(k) === 4) {
        tr.box(u, 1.95, 0, 1.22, 2.57, 3.23, 0x4d5a68)
        tr.box(u, 1.95, 0, 0.052, 2.58, 3.25, steel)
      }
      tr.box(u, 2.29, 1.606, 1.12, 1.19, 0.075, 0x172b41)
      tr.light(u, 2.3, 1.65, 1.038, 1.056, 0.04, (k + n) % 3 ? 0xffde90 : 0xffad4e)
      tr.box(u, 2.78, 1.689, 1.04, 0.048, 0.058, 0xc6944c)
      if ((k + n) % 2 === 0) {
        const silhouette = (k + n) % 4 ? 0x433634 : 0x222b33
        const at = u + 0.055 * (n + (k % 2))
        tr.put(shoulders, u, 1.785, 1.692, 0.327, 0.376, 0.08, silhouette)
        tr.box(at, 2.175, 1.697, 0.153, 0.18, 0.061, silhouette)
        tr.gem(at, 2.39, 1.695, 0.158, 0.205, 0.069, silhouette)
      }
    }
    for (const d of [-1, 1]) {
      tr.box(x + 8.57 * d, 2.26, 0, 0.11, 1.25, 2.72, 0x142435)
      tr.light(x + 8.63 * d, 1.09, 1, 0.11, 0.28, 0.35, lamp)
    }
  }
  shoulders.dispose()
  const train = joint(parent, 0, 7.54, -24)
  tr.finish(train)
  return (t) => {
    train.position.x = ((t * 10.5 + 83) % 176) - 88
  }
}

function harbor(parent) {
  const b = new Batch()
  const water = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 coord;
      void main(){
        coord=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 coord;uniform float clock;
      void main(){
        float ripples=.32*sin(coord.x*.7+coord.y*4.12+clock)+.47*sin(coord.x*1.1+coord.y*2.36-clock*.56);
        float glints=smoothstep(.3,.88,ripples);
        vec3 tint=mix(vec3(.038,.133,.214),vec3(.052,.391,.49),glints);
        tint+=vec3(.246,.147,.06)*glints*smoothstep(.8,1.,cos(coord.x*.392+ripples*.28));
        gl_FragColor=vec4(tint,1.);
      }`,
  })
  const tide = mesh(parent, new T.PlaneGeometry(263, 263), water, 0, -2.4, 0)
  tide.rotation.x = -half
  // Teal drawbridge towers with a warm strand of navigation lights.
  for (const x of [-22, 22]) {
    for (const z of [-38, -34]) {
      b.box(x, 3.5, z, 1.08, 25, 1.1, 0x2c6069)
      b.light(x, 13, z + 0.59, 0.12, 5, 0.07, 0x6befee)
      b.light(x, 16.22, z, 0.51, 0.28, 0.51, 0xff6947)
    }
    for (const y of [4, 10, 15]) b.box(x, y, -36, 1, 0.66, 5.4, 0x31646b)
  }
  b.box(0, 3.85, -36, 157, 1.25, 6.5, 0x1a444e)
  for (const z of [-38, -34]) {
    const cable = []
    for (let k = -30; k <= 30; k++) {
      const x = k * 2.2
      const y = 6.2 + 8.76 * (1 - Math.abs((Math.abs(x) % 44) - 22) / 22) ** 2
      cable.push([x, y, z])
      b.box(x, (y + 4.2) * 0.5, z, 0.061, y - 4.2, 0.061, 0x497d82)
      b.light(x, y + 0.073, z, 0.192, 0.192, 0.192, lamp)
    }
    b.wire(cable, 0.092, 0x2b3a46)
  }
  for (const d of [-1, 1]) {
    const x = 29 * d
    for (const z of [-14, 19]) {
      for (const dir of [-1, 1]) {
        b.box(x + dir * 2.41, 2, z, 1.2, 25, 0.9, 0xc76021, 0, 0, dir * 0.165)
        b.light(x + dir * 2, 10.42, z, 0.17, 7, 0.13, amber)
      }
      b.box(x, 18.85, z, 1.41, 8.84, 0.92, 0xc3671f)
      b.wire(
        [
          [x, 14.6, z - 17],
          [x, 23, z],
          [x, 14.6, z + 17],
        ],
        0.09,
        steel,
      )
      b.box(x, 10.41, z - 13, 0.09, 8.7, 0.12, steel)
      b.box(x, 5.54, z - 13, 1.43, 0.56, 1.6, amber)
    }
  }
  b.finish(parent)
  return (t) => {
    water.uniforms.clock.value = t
  }
}

function ballroom(parent) {
  const b = new Batch()
  for (let k = 0; k < 48; k++) {
    const a = (k * pi) / 24,
      sn = Math.sin(a),
      cs = Math.cos(a)
    const h = 18 + 4 * Math.cos(a * 8)
    b.box(sn * 27, h / 2 - 2, cs * 27, 3.63, h + 5, 1.2, k % 2 ? 0x311d39 : 0x601e38, 0, a)
    b.box(sn * 26.34, h / 2, cs * 26.34, 0.51, h, 1, 0xb8864c, 0, a)
    b.light(sn * 25.8, h / 2, cs * 25.8, 0.13, h, 0.12, amber, 0, a)
    const r = 25
    b.light(sn * r, 7.88, cs * r, 3.29, 0.12, 0.25, 0xffc471, 0, a)
    for (let l = 0; l < 6; l++)
      b.box(sn * 26.11, 4.15 + l * 0.61, cs * 26.11, 2.78, 0.115, 0.22, 0x9a5248, 0, a)
    b.box(sn * 18, 12.95, cs * 18, 2.52, 0.57, 1.25, 0x683b37, 0, a)
    b.light(sn * 18, 12.63, cs * 18, 2.5, 0.12, 1.22, lamp, 0, a)
  }
  for (const d of [-1, 1])
    for (let j = 0; j < 7; j++) {
      const x = d * (1.19 + j * 1.39),
        height = 12.45 - 0.57 * j
      b.box(x, height * 0.5, -19.76, 1.25, height, 0.59, 0x7b2732, 0, 0, -d * 0.055 * j)
      b.light(x, height * 0.5, -19.35, 0.21, height, 0.11, 0xffbc60, 0, 0, -d * 0.055 * j)
    }
  b.finish(parent)
}

export function backdrop(parent, venue) {
  if (venue !== 2) skyline(parent, venue)
  if (venue === 0) return viaduct(parent)
  if (venue === 1) return harbor(parent)
  else ballroom(parent)
  return null
}
