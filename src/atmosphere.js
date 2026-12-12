import { streetSurface, time } from './surfaces.js'
import * as T from '../vendor/three.js'

// The complete road, kerb and sidewalk share one receiving material and a
// continuous world-space grain field, including across block boundaries.
export function pavement() {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const night = { value: 0 }
  material.userData.dark = night
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dark = night
    shader.vertexShader =
      'varying vec3 worldPt;varying float kerb;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    worldPt=(modelMatrix*vec4(position,1.0)).xyz;
    kerb=1.-abs(normal.y);
  `,
      )
    shader.fragmentShader =
      `
    varying vec3 worldPt;
    varying float kerb;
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
    float v=min(local.x,local.y), u=max(local.x,local.y);
    float paving=step(.1,worldPt.y);
    float tar=(1.-paving)*(1.-kerb);
    float grain=daub(p*.21);
    vec3 pt=worldPt;
    // Sample vertical kerbs along their height. Break up long repeats in the asphalt.
    pt.xz+=kerb*pt.y+tar*vec2(.19*grain,.14*sin(p.x*.5+p.y*.72));
    float face=smoothstep(10.25,12.2,v);
    float gutter=exp(-abs(v-7.49)*4.3);
    float worn=.835+.165*grain+.06*grit(floor(p*24.));
    float strip=step(.31,diffuseColor.r)*tar;
    vec3 day=outgoingLight*(1.05-.33*strip)*vec3(1.01,1.04,1.1);
    vec3 nightLight=outgoingLight*vec3(.31,.49,.82)+vec3(.004,.012,.022);
    vec3 base=mineral(pt,mix(day,nightLight,dark)*worn,diffuseColor.rgb);
    // Thin occlusion where the rowhouse meets the pavement and around the gutter.
    base*=1.-.49*face-.39*gutter;
    float boundary=abs(fract(u*.83)-.5);
    base*=1.-.3*kerb*(1.-smoothstep(.006,.016,boundary));
    float studs=length(fract(p*15.)-.5);
    base=mix(base,vec3(.42,.145,.055)*(.58+.42*smoothstep(.19,.35,studs))*
      (.32+outgoingLight.g)*(1.-.52*dark),step(.143,worldPt.y));
    if (dark>.5) {
      float wetPatch=daub(p*vec2(.39,1.04))*.62+daub(p*vec2(1.3,3.6))*.38;
      float shine=smoothstep(.42,.73,wetPatch);
      float grazing=pow(1.-abs(normalize(cameraPosition-worldPt).y),2.);
      float lamp=exp(-length(local-vec2(8.42))*.52);
      float glow=daub(vec2(u*.098,v*1.07)+.32*wetPatch*vec2(1.,2.));
      float reflection=(.015+shine*.116)*smoothstep(.31,.89,glow)*grazing;
      base+=vec3(1.,.43,.103)*(reflection+lamp*(.23+.13*shine)+.09*glow*paving);
      base+=vec3(.035,.103,.154)*(.62*shine+.08)*grazing;
    }
    outgoingLight=base;
    #include <opaque_fragment>
  `,
      )
    streetSurface(shader)
  }
  return material
}

// Only the pennant tips move. The cable and the light mounts stay tensioned.
export function streetFurniture() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.userData.furniture = true
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.vertexShader =
      'uniform float clock; attribute float effect; varying float lamp;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      lamp=step(1.5,effect);
      if (effect==1.) {
        float gust = clock*2.3 + position.x*.93 + position.z*.59;
        transformed.z += .13*sin(gust)+.073*sin(gust*1.95);
        transformed.y += .035*cos(gust*1.7);
      }
      `,
      )
    s.fragmentShader =
      'varying float lamp;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight+=vColor.rgb*lamp*1.07;
      #include <opaque_fragment>
    `,
      )
  }
  return mat
}

export function festival(batch, offset) {
  const sag = (x) => 6.33 + 0.022 * x * x
  const cloth = ['#db542e', '#249799', '#ffb634', '#dce9bd', '#298da4']
  for (let i = -16; i < 16; i++) {
    const x = i * 0.74,
      q = x + 0.74
    const a = [x, sag(x), offset],
      b = [q, sag(q), offset]
    const c = [q, sag(q) + 0.031, offset],
      d = [x, sag(x) + 0.031, offset]
    batch.quad(a, b, c, d, '#182f40')
    batch.quad(b, a, d, c, '#182f40')
    if (i % 3 === 0) {
      batch.box(x, sag(x) - 0.26, offset, 0.14, 0.17, 0.14, '#ffdd91', true)
      batch.box(x, sag(x) - 0.09, offset, 0.075, 0.096, 0.075, '#16263a')
    } else {
      const shade = cloth[(i + 16) % cloth.length]
      const h = sag(x + 0.36) - 0.58
      const bottomLeft = [x + 0.32, h, offset + 0.05],
        bottomRight = [x + 0.38, h, offset + 0.06]
      const topLeft = [x + 0.07, sag(x + 0.07), offset],
        topRight = [q - 0.07, sag(q - 0.07), offset]
      for (const [l, bl, br, r] of [
        [topLeft, bottomLeft, bottomRight, topRight],
        [topRight, bottomRight, bottomLeft, topLeft],
      ]) {
        const start = batch.positions.length / 3
        batch.quad(l, bl, br, r, shade)
        batch.effects[start + 1] = batch.effects[start + 2] = 1
      }
    }
  }
}
