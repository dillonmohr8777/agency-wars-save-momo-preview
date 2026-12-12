import { streetSurface } from './surfaces.js'
import * as T from '../vendor/three.js'
import { random } from './city.js'

// World-space shadow bands and dappled highlights continue across adjacent city blocks.
export function pavement() {
  const material = new T.MeshBasicMaterial({ vertexColors: true })
  const night = { value: 0 }
  material.userData.dark = night
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dark = night
    shader.vertexShader =
      'varying vec3 worldPt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    worldPt=(modelMatrix*vec4(position,1.0)).xyz;
  `,
      )
    shader.fragmentShader =
      `
    varying vec3 worldPt;
    uniform float dark;
    float grit(vec2 p){
       vec3 q=fract(vec3(p.xyx)*vec3(.103,.097,.123));
       q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    float daub(vec2 p){
       vec2 cell=floor(p), t=fract(p);t=t*t*(3.-2.*t);
       return mix(mix(grit(cell),grit(cell+vec2(1,0)),t.x),mix(grit(cell+vec2(0,1)),grit(cell+1.),t.x),t.y);
    }
  ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 p=worldPt.xz;
    vec2 local=abs(mod(p+vec2(41.),82.)-41.);
    vec2 l=abs(mod(p+vec2(35.,31.),82.)-41.);
    float shade=smoothstep(8.5,10.,min(l.x,l.y));
    float puddle=daub(p*vec2(.39,1.04))*.55+daub(p*vec2(1.3,3.6))*.27+daub(p*vec2(2.,7.))*.18;
    float shine=smoothstep(.50,.74,puddle);
    float gritLight=(.90+.22*grit(floor(p*31.)));
    float falloff=pow(1.-abs(normalize(cameraPosition-worldPt).y),2.);
    float windowLight=smoothstep(.51,.92,daub(p*vec2(1.4,.17)));
    float lamps=exp(-length(local-vec2(6.8,8.))*.55);
    vec3 sunlit=outgoingLight*mix(vec3(1.28,1.18,1.03),vec3(.46,.62,.81),shade);
    sunlit+=vec3(.078,.112,.126)*falloff*(.70+shine*.32);
    vec3 afterDark=outgoingLight*vec3(.34,.58,.86)+vec3(.008,.022,.043);
    afterDark+=vec3(1.,.423,.085)*((.08+shine*.21)*windowLight*falloff+lamps*(.15+shine*.12));
    afterDark+=vec3(.045,.21,.27)*(shine*.37+.08)*falloff;
    outgoingLight=mineral(worldPt,mix(sunlit,afterDark,dark)*gritLight,diffuseColor.rgb);
    #include <opaque_fragment>
  `,
      )
    streetSurface(shader)
  }
  return material
}
// Layered, asymmetric canopies made from leaf fans, deliberately kept in the city geometry batch.
export function canopy(batch, x, z, seed) {
  const rand = random(seed),
    warm = rand() > 0.63
  const palette = warm
    ? ['#773b34', '#aa4530', '#cc6326', '#d38b2c', '#ffd55c']
    : ['#103e48', '#145849', '#367c51', '#69a35c', '#bbc86c']
  const height = 4.7 + rand() * 0.8
  batch.box(x, 0.2, z, 0.24, height * 0.74, 0.28, '#462f2c')
  for (let j = 0; j < 7; j++) {
    const a = j * 2.41 + rand() * 0.54,
      w = j === 0 ? 0 : 1.54 * rand() + 0.46
    const cx = x + Math.sin(a) * w,
      cz = z + Math.cos(a) * w,
      y = height - w * 0.41 + rand() * 0.8
    const u = [x - 0.12, 2.25, z - 0.13],
      v = [x + 0.12, 2.25, z + 0.13]
    batch.quad(u, v, [cx + 0.09, y, cz], [cx - 0.09, y, cz], '#49332e')
    batch.quad(v, u, [cx - 0.09, y, cz], [cx + 0.09, y, cz], '#593f2a')
    const radius = 1.24 + rand() * 0.86
    let last
    for (let ring = 0; ring < 6; ring++) {
      const row = []
      for (let k = 0; k < 9; k++) {
        const az = (k * Math.PI * 2) / 9 + ring * 0.12
        const r = radius * Math.sin((Math.PI * ring) / 5) * (0.79 + 0.29 * rand())
        row.push([
          cx + Math.cos(az) * r,
          y + radius * (ring * 0.29 - 0.78) + rand() * 0.22,
          cz + Math.sin(az) * r,
        ])
      }
      if (last)
        for (let k = 0; k < 9; k++) {
          const c = palette[Math.min(4, Math.max(0, Math.floor(ring - 1.32 + rand() * 1.46)))]
          const n = (k + 1) % 9
          batch.quad(last[k], row[k], row[n], last[n], c)
        }
      last = row
    }
    for (let k = 0; k < 34; k++) {
      const az = rand() * Math.PI * 2,
        el = (rand() - 0.5) * 2.42
      const r = radius * Math.cos(el) * 1.08,
        X = cx + Math.sin(az) * r,
        Z = cz + Math.cos(az) * r,
        Y = y + Math.sin(el) * radius * 0.66
      const h = 0.14 + rand() * 0.25
      const co = palette[Math.floor(2.36 + el * 1.25 + rand() * 0.95)]
      batch.quad(
        [X - h, Y, Z],
        [X, Y + 0.24, Z - h],
        [X + h, Y + 0.19, Z],
        [X, Y - 0.18, Z + h],
        co || palette[3],
      )
    }
  }
}
export function festival(batch, offset) {
  const sag = (x) => 6.54 + 0.015 * x * x
  for (let i = -19; i < 19; i++) {
    const x = i * 0.58,
      q = x + 0.58
    batch.quad(
      [x, sag(x), offset],
      [q, sag(q), offset],
      [q, sag(q) + 0.033, offset],
      [x, sag(x) + 0.033, offset],
      '#182f40',
    )
    if (i % 2 === 0) {
      batch.box(x, sag(x) - 0.25, offset, 0.124, 0.2, 0.13, i % 4 ? '#ffc955' : '#8effe3')
      batch.box(x, sag(x) - 0.064, offset, 0.065, 0.08, 0.06, '#16263a')
    } else {
      const col = ['#e6733e', '#168b91', '#f0b130', '#449cb4'][Math.floor((i + 19) / 2) % 4]
      batch.quad(
        [x - 0.2, sag(x), offset],
        [x, sag(x) - 0.42, offset + 0.062],
        [x + 0.024, sag(x) - 0.43, offset + 0.06],
        [x + 0.21, sag(x), offset],
        col,
      )
    }
  }
}
