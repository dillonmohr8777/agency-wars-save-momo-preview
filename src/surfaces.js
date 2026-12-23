import { mirror, mirrorProjection, wet } from './weather.js'
import * as T from '../vendor/three.js'
const bank = new Map()
const images = new T.TextureLoader()
// Full graphics on a desktop GPU uses the sharpened sheets. Light graphics keeps the originals.
const sharpened = new Set([
  'frontages',
  'rowhomes',
  'road',
  'sidewalk',
  'lawn',
  'masonry',
  'grain',
  'road-arm',
])
export const finish = { fine: false }
export const sheet = (name) =>
  './assets/' + name + (finish.fine && sharpened.has(name) ? '-hd' : '') + '.webp'
function surface(name, color = true, panorama = false) {
  const plain = './assets/' + name + '.webp'
  const t = images.load(sheet(name), undefined, undefined, () => {
    if (t.image?.src?.endsWith(plain.slice(1))) return
    images.load(plain, (spare) => {
      t.image = spare.image
      t.needsUpdate = true
    })
  })
  if (color) t.colorSpace = T.SRGBColorSpace
  t.wrapS = T.RepeatWrapping
  if (!panorama) t.wrapT = T.RepeatWrapping
  t.anisotropy = finish.fine ? 8 : 4
  return t
}
export const texture = (name, color = true, panorama = false) => {
  if (!bank.has(name)) bank.set(name, surface(name, color, panorama))
  return bank.get(name)
}
let probe
export function lighting() {
  if (!probe)
    probe = new T.HDRLoader()
      .loadAsync('./assets/urban.hdr')
      .then((t) => {
        t.mapping = T.EquirectangularReflectionMapping
        return t
      })
      .catch((e) => {
        probe = null
        throw e
      })
  return probe
}
export const sun = { value: 1 },
  rain = { value: 0.28 },
  time = { value: 0 }
export function skyTextures(uniforms) {
  Object.assign(uniforms, {
    daySky: { value: texture('clouds', false, true) },
    warmSky: { value: texture('sunset', false, true) },
    sun,
    weatherTime: time,
  })
}
export const skyLight = String.raw`
  uniform sampler2D daySky,warmSky;
  uniform float sun,weatherTime;
`
export function streetSurface(shader) {
  Object.assign(shader.uniforms, {
    mirror,
    mirrorProjection,
    wet,
    stones: { value: texture('sidewalk') },
    tarmac: { value: texture('road') },
    roadNormal: { value: texture('grain', false) },
    roadArm: { value: texture('road-arm', false) },
    sun,
    rain,
  })
  shader.fragmentShader =
    `
    uniform sampler2D stones,tarmac,roadNormal,roadArm;
    uniform float sun,rain,wet; uniform mat4 mirrorProjection; uniform sampler2D mirror;
    vec3 mineral(vec3 pt,vec3 light,vec3 base){
      vec2 u=pt.xz;
      vec2 uv=u*.165;
      vec3 a=texture2D(tarmac,uv).rgb;
      vec3 n=texture2D(roadNormal,uv).xyz*2.-1.;
      vec3 arm=texture2D(roadArm,uv).rgb;
      vec3 viewDir=normalize(cameraPosition-pt);
      float angleTerm=pow(clamp(1.-abs(viewDir.y),0.,1.),4.);
      float water=smoothstep(.31,.74,texture2D(tarmac,u*.046).r*3.+.07*arm.r);
      float darken=mix(.94,.55,water*rain);
      float diff=clamp(dot(normalize(vec3(-.57,.71,-.43)),normalize(n.xzy)),.15,1.);
      float pavement=step(.23,base.r)*step(.78,base.b/max(.0001,base.r))*(1.-step(.95,base.r));
      vec3 roadLight=light*(.30+a*4.96)*darken*(.63+diff*.52)*(.67+.36*arm.r);
      float glint=clamp(.53+n.x*.28+n.y*.21+water*.15,0.,1.);
      vec3 spec=mix(vec3(.038,.074,.136),vec3(.19,.25,.33),sun)*glint*angleTerm*(.43+.95*rain);
      vec3 pavementStone=texture2D(stones,u*.235).rgb;
      vec3 paving=light*(.24+pavementStone*2.55);
      vec3 paint=mix(roadLight+spec,paving,pavement);
      if(wet>.5){
         vec4 clip=mirrorProjection*vec4(pt,1.);
         vec2 coords=clip.xy/max(clip.w,.001)*.5+.5;
         float puddle=clamp(.83-.96*arm.g+.76*water,.11,.88);
         coords+=n.xy*vec2(.019,.051)*(1.13-puddle);
         vec3 gloss=texture2D(mirror,clamp(coords,.001,.999)).rgb;
         float edge=smoothstep(0.,.07,min(min(coords.x,1.-coords.x),min(coords.y,1.-coords.y)));
         paint=mix(paint,gloss*vec3(.68,.74,.94),edge*puddle*(.73+.25*angleTerm));
      }
      return paint;
    }
 ` + shader.fragmentShader
}
export function stoneAndGrass() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      lawn: { value: texture('lawn') },
      stone: { value: texture('sidewalk') },
      weatherTime: time,
    })
    shader.vertexShader =
      'varying vec3 pt;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pt=position;')
    shader.fragmentShader =
      'varying vec3 pt;uniform sampler2D stone,lawn; uniform float weatherTime;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec3 d=diffuseColor.rgb;
     vec3 ground=texture2D(lawn,pt.xz*.134).rgb;
     vec3 tile=texture2D(stone,pt.xz*.184).rgb;
     if(d.b>d.r*1.35&&d.g>d.r*1.45){
       float w=.74*sin(dot(pt.xz,vec2(.17,.46))+weatherTime)+.19*sin(pt.x*.9+pt.z*3.1+weatherTime*2.);
       outgoingLight*=vec3(.58,.82,.95)*(.97+w*.21);
       outgoingLight+=vec3(.32,.39,.42)*pow(max(w,0.),9.);
     }else if(d.g>d.r*1.10){
       outgoingLight*=mix(vec3(.64,.81,.51),ground*vec3(3.5,5.1,3.1),.73)+.18;
     }else outgoingLight*=.54+tile*2.12;
     #include <opaque_fragment>
   `,
      )
  }
  return mat
}
let leaf
export function trees(list) {
  if (!list.length) return null
  if (!leaf) {
    const map = texture('canopy')
    leaf = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.44, alphaToCoverage: true })
    leaf.userData.persistent = true
    leaf.onBeforeCompile = (shader) => {
      shader.uniforms.gust = time
      shader.vertexShader =
        'uniform float gust;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      transformed.x+=.012*pow(uv.y,2.)*sin(gust*1.25+7.*uv.x+instanceMatrix[3].x);
    `,
        )
    }
  }
  const m = new T.InstancedMesh(new T.PlaneGeometry(), leaf, list.length * 3),
    o = new T.Object3D()
  for (let i = 0; i < list.length; i++) {
    const [x, y, z, h, yaw, tint] = list[i]
    for (let j = 0; j < 3; j++) {
      const side = i * 3 + j
      o.position.set(x, y + h * 0.468, z)
      o.rotation.set(0, yaw + (j * Math.PI) / 3, 0)
      o.scale.set(h * (j === 2 ? 0.93 : 1.02), h, 1)
      o.updateMatrix()
      m.setMatrixAt(side, o.matrix)
      m.setColorAt(side, new T.Color(tint).multiplyScalar(j === 1 ? 0.91 : 1.08))
    }
  }
  m.castShadow = true
  return m
}
