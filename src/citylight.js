// Path-traced light for the open-world city. Three maps cover all 400 blocks at 0.4 m a texel:
// open sky at three heights, daylight bounced off the street, and lamps and shop windows
// after dark. The bake uses the same block builder as the game (tools/gpu/light.py).
// Until the maps arrive, or if they never do, the city keeps its original shading.
import * as T from '../vendor/three.js'
import { baked } from './light-frame.js'

const blank = (r, g, b) => {
  const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1)
  t.needsUpdate = true
  return t
}
const uniforms = {
  openSky: { value: blank(255, 255, 255) },
  dayBounce: { value: blank(0, 0, 0) },
  nightGlow: { value: blank(0, 0, 0) },
  lightFrame: { value: new T.Vector3(baked.origin, baked.origin, 1 / baked.extent) },
  lightScale: { value: new T.Vector2(baked.scale.bounce, baked.scale.night) },
  lightOn: { value: 0 },
  afterDark: { value: 0 },
}
export const cityLight = uniforms
let request,
  tries = 0,
  nextTry = 0
export function loadCityLight(small) {
  // This runs every frame. After a failure, wait 30 seconds and give up after three.
  if (request || tries > 2 || performance.now() < nextTry) return request
  tries++
  request = (async () => {
    const root = './assets/light/'
    const read = async (name) => {
      const response = await fetch(root + name + (small ? '-s' : '') + '.webp')
      if (!response.ok) throw Error('Light map ' + name + ' unavailable')
      const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
      const t = new T.Texture(image)
      t.flipY = false
      t.generateMipmaps = false
      t.minFilter = T.LinearFilter
      t.needsUpdate = true
      return t
    }
    const [sky, bounce, night] = await Promise.all(['sky', 'bounce', 'night'].map(read))
    uniforms.openSky.value = sky
    uniforms.dayBounce.value = bounce
    uniforms.nightGlow.value = night
    uniforms.ready = true
  })().catch(() => {
    nextTry = performance.now() + 30000
    request = null
  })
  return request
}
export function cityLightTick(dt, night) {
  uniforms.afterDark.value = night ? 1 : 0
  if (uniforms.ready && uniforms.lightOn.value < 1)
    uniforms.lightOn.value = Math.min(1, uniforms.lightOn.value + dt * 1.5)
}

// Runs after the material's own shader edits. Only indirect light changes, so the
// sun and its moving shadows stay exactly as they were.
export function receiveCityLight(material, name) {
  const own = material.onBeforeCompile
  material.onBeforeCompile = (shader, gl) => {
    own?.call(material, shader, gl)
    for (const key of [
      'openSky',
      'dayBounce',
      'nightGlow',
      'lightFrame',
      'lightScale',
      'lightOn',
      'afterDark',
    ])
      shader.uniforms[key] = uniforms[key]
    shader.vertexShader =
      'varying vec3 litPoint;varying vec3 litFacing;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        litPoint=(modelMatrix*vec4(position,1.)).xyz;
        litFacing=mat3(modelMatrix)*normal;`,
      )
    shader.fragmentShader =
      `varying vec3 litPoint;varying vec3 litFacing;
      uniform sampler2D openSky,dayBounce,nightGlow;
      uniform vec3 lightFrame;uniform vec2 lightScale;uniform float lightOn,afterDark;
      ` +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        if(lightOn>0.){
          vec3 out_=normalize(litFacing);
          vec2 spot=(litPoint.xz+out_.xz*.62-lightFrame.xy)*lightFrame.z;
          float h=litPoint.y;
          vec3 open=texture2D(openSky,spot).rgb;
          float seen=h<1.6?mix(open.r,open.g,clamp((h-.2)/1.4,0.,1.)):mix(open.g,open.b,clamp((h-1.6)/2.9,0.,1.));
          seen=mix(seen,.86,smoothstep(4.5,15.,h));
          float shade=mix(.2,1.24,smoothstep(.03,.74,seen));
          vec3 paintTone=diffuseColor.rgb;
          vec3 day=texture2D(dayBounce,spot).rgb;day*=day*lightScale.x;
          vec3 night=texture2D(nightGlow,spot).rgb;night*=night*lightScale.y;
          float reach=1.-smoothstep(1.5,9.,h);
          float under=.62+.38*step(out_.y,-.5)+.12*abs(out_.x);
          reflectedLight.indirectDiffuse*=mix(1.,mix(shade,.55+.45*shade,afterDark),lightOn);
          reflectedLight.indirectDiffuse+=lightOn*paintTone*mix(day*2.*(.35+.65*reach)*under,night*vec3(6.2,5.2,4.2)*reach,afterDark);
        }`,
      )
    // The street shader cools everything it draws at night. Shop light lands on top of that.
    if (name === 'street')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if(lightOn*afterDark>0.){
          vec2 spot=(litPoint.xz-lightFrame.xy)*lightFrame.z;
          vec3 spill=texture2D(nightGlow,spot).rgb;spill*=spill*lightScale.y;
          // Pools by the glass, and the crown of the road stays moonlit.
          spill*=smoothstep(.055,.2,spill.r)*1.55;
          float grit=dot(outgoingLight,vec3(.33));
          float stone=mix(.17,.42,step(.1,litPoint.y));
          outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.02,.96,.7),lightOn*clamp(spill.r*3.2,0.,.8));
          outgoingLight+=lightOn*spill*vec3(2.75,2.62,1.32)*(stone+grit*1.6);
          outgoingLight*=mix(1.,.66+.44*smoothstep(.05,.7,texture2D(openSky,spot).r),lightOn);
        }
        #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'city-light/' + name
  return material
}
