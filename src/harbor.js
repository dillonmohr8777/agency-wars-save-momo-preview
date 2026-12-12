import { skyTextures, skyLight } from './surfaces.js'
import * as T from '../vendor/three.js'
import { random, clamp } from './city.js'

const oceanNoise = `
 float hash(vec2 p) {
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float waves(vec2 p) {
    vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
`
let skyMap
export function twilight() {
  if (!skyMap) {
    skyMap = new T.TextureLoader().load('./assets/sky.webp')
    skyMap.wrapS = T.RepeatWrapping
  }
  const m = new T.ShaderMaterial({
    depthWrite: false,
    side: T.BackSide,
    uniforms: { time: { value: 0 }, noon: { value: 0 }, painted: { value: skyMap }, urban: { value: 0 } },
    vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      skyLight +
      oceanNoise +
      `
 varying vec3 ray;uniform float time,noon,urban;uniform sampler2D painted;
 void main(){
   vec3 rd=normalize(ray);
   float alt=max(.0,rd.y);
   vec2 uv=rd.xy;
   vec3 key=normalize(vec3(.26,.168,-1.));
   float h=distance(key,rd);
   vec3 horizon=mix(vec3(.42,.79,.77),vec3(1.,.85,.58),noon);
   vec3 zenith=mix(vec3(.028,.081,.175),vec3(.055,.34,.56),noon);
   vec3 sky=mix(horizon,zenith,1.-exp(-alt*12.6));
   vec2 p=rd.xz/(.32+alt)*3.6+vec2(time*.012,0.);
   float c=waves(p)*.55+waves(p*2.1)*.25+waves(p*5.3)*.14+waves(p*10.)*.06;
   vec3 clouds=mix(vec3(.071,.24,.36),vec3(.88,.83,.68),noon)+vec3(.33,.31,.19)*(1.-smoothstep(.52,.61,c));
   sky=mix(sky,clouds,smoothstep(.52,.58,c)*.65*smoothstep(.015,.15,alt));
   float beam=waves(vec2(rd.x*17.-alt*13.+time*.028,2.))*.74+waves(vec2(rd.x*75.-alt*60.+time*.06,4.))*.26;
   sky+=vec3(.10,.45,.46)*smoothstep(.46,.92,beam)*exp(-h*3.)*.68;
   float stars=hash(floor(rd.xy*500.));
   sky+=vec3(1.,.89,.62)*step(.9982,stars)*(.7+.3*sin(time+stars*17000.))*smoothstep(.055,.28,alt)*(1.-noon);
   sky+=vec3(1.,.78,.38)*(.56*exp(-h*17.)+.35*exp(-h*5.));
   sky=mix(sky,vec3(1.,.964,.73),1.-smoothstep(.037,.038,h));
   vec2 coord=vec2(.382+atan(rd.x,-rd.z)/6.283185,.445+asin(clamp(rd.y,-1.,1.))/3.14159);
   vec3 vista=texture2D(painted,coord).rgb;
   vec3 night=mix(vista*vec3(.17,.34,.59),sky,.60);
   vec3 lit=mix(night,vista,noon);
   float light=pow(max(0.,dot(rd,normalize(vec3(-.339,.191,-1.)))),32.);
   lit+=vec3(1.,.68,.23)*light*.11*noon;
   vec3 result=mix(sky,lit,step(.02,dot(vista,vec3(1.))));
   result=mix(result,vec3(.671,.8,.863),urban*(1.-smoothstep(-.035,.12,rd.y)));
   vec2 uvSky=vec2(.733+atan(rd.x,-rd.z)/6.283185+weatherTime*.00012,.5+asin(clamp(rd.y,-1.,1.))/3.1415926);
   vec3 daylight=texture2D(daySky,uvSky).rgb;
   vec3 sunset=texture2D(warmSky,uvSky).rgb;
   vec3 cloud=mix(sunset,daylight,smoothstep(.53,.98,sun)*.91);
   cloud+=vec3(.31,.11,.018)*(1.-smoothstep(.51,.88,sun))*smoothstep(.13,.44,sun)*exp(-abs(rd.y)*4.);
   cloud=mix(vec3(.66,.78,.85),cloud,smoothstep(-.045,.16,rd.y));
   float dusk=1.-noon;
   result=mix(result,mix(cloud,cloud*vec3(.15,.27,.51)+vec3(.012,.025,.057),dusk),urban*(.8-.26*dusk));
   result=mix(result,sunset,.18*noon*(1.-urban)*smoothstep(0.,.17,rd.y));
   gl_FragColor=vec4(result,1.);
 }`,
  })
  skyTextures(m.uniforms)
  return new T.Mesh(new T.SphereGeometry(355, 32, 24), m)
}
export function motes(seed, count, radius) {
  const r = random(seed),
    xyz = []
  for (let i = 0; i < count; i++)
    xyz.push(r() * radius * 2 - radius, r() * radius * 1.07 - 0.2, r() * radius * 2 - radius)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, density: { value: radius > 10 ? 1.7 : 0.66 } },
    vertexShader: `uniform float time,density;varying float glow; varying float kind;
 void main(){
   float seed=dot(position,vec3(12.73,82.137,9.1));
   kind=fract(seed);vec3 pos=position;
   pos.y+=sin(time*.53+seed)*.19;
   pos.x+=cos(time*.64+seed*.78)*.24;
   pos.z+=sin(time*.59+seed)*.25;
   vec4 p=modelViewMatrix*vec4(pos,1.);
   glow=(.55+.44*sin(seed+time*(.79+kind)))*smoothstep(.1,.85,-p.z);
   gl_PointSize=clamp((5.+kind*26.)*density/(-p.z),1.,19.);
   gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `varying float glow,kind;
 void main(){
  float r=length(gl_PointCoord-.5);
  vec3 color=kind>.45?vec3(.38,1.,.94):vec3(1.,.62,.16);
  gl_FragColor=vec4(color,(.32*exp(-r*8.)+1.1*(1.-smoothstep(.032,.135,r)))*glow);
 }`,
  })
  const points = new T.Points(geo, m)
  points.frustumCulled = false
  return points
}
let mist
export function bloomTexture() {
  if (mist) return mist
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const c = cv.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [offset, opacity] of [
    [0, 1],
    [0.055, 0.77],
    [0.18, 0.38],
    [0.43, 0.126],
    [1, 0],
  ])
    g.addColorStop(offset, 'rgba(255,255,255,' + opacity + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  mist = new T.CanvasTexture(cv)
  return mist
}
function pier() {
  const r = random(18295),
    g = new T.Group()
  const pos = [],
    col = []
  function tri(a, b, d, c, shade = 1) {
    pos.push(...a, ...b, ...d)
    const tint = new T.Color(c).multiplyScalar(shade)
    for (let j = 0; j < 3; j++) col.push(tint.r, tint.g, tint.b)
  }
  function quad(a, b, c, d, t, v = 1) {
    tri(a, b, c, t, v)
    tri(a, c, d, t, v)
  }
  function box(x, y, z, w, h, d, c) {
    const x0 = x - w * 0.5,
      x1 = x + w * 0.5,
      z0 = z - d * 0.5,
      z1 = z + d * 0.5,
      t = y + h
    quad([x0, y, z1], [x1, y, z1], [x1, t, z1], [x0, t, z1], c)
    quad([x0, t, z1], [x1, t, z1], [x1, t, z0], [x0, t, z0], c, 1.6)
    for (const a of [x0, x1]) quad([a, y, z0], [a, y, z1], [a, t, z1], [a, t, z0], c, a === x0 ? 0.62 : 0.84)
  }
  function cable(x, y, X, Y, z, w, c) {
    const ux = Y - y,
      uy = x - X,
      f = w / Math.hypot(ux, uy)
    quad([x, y, z], [X, Y, z], [X + f * ux, Y + f * uy, z], [x + f * ux, y + f * uy, z], c)
  }
  const glows = []
  function lamp(x, y, z, w, c) {
    glows.push([x, y, z, w, c])
  }
  const tiers = ['#376980', '#284960', '#112f46']
  for (let l = 0; l < 3; l++)
    for (let i = -28; i < 28; i++) {
      const x = i * 1.18,
        z = -39 + l * 8 - r() * 4,
        h = 0.8 + r() * [6.4, 4, 1.7][l],
        w = 0.64 + r() * 0.59,
        c = tiers[l]
      box(x, -0.65, z, w, h, 1, c)
      if (i % 3 === 0) box(x, h - 0.66, z, w * 0.6, 0.32, 0.7, c)
      if (i % 6 === 0) box(x, h - 0.6, z, 0.065, 0.7, 0.1, c)
      for (let u = -0.34; u < 0.39; u += 0.18)
        for (let y = 0.12; y < h - 0.8; y += 0.25) {
          if (r() < 0.43) continue
          box(x + u * w, y, z + 0.517, 0.067, 0.088, 0.02, r() < 0.36 ? '#ffc370' : '#82d9db')
        }
    }
  for (const [x, h] of [
    [-3.9, 6.45],
    [-2.5, 5.65],
    [6.4, 4.8],
  ]) {
    const z = -24
    box(x, -0.4, z, 1.18, h, 0.9, '#17445d')
    for (let i = 0; i < 4; i++) {
      box(x, h - 0.43 + i * 0.24, z, 1.19 - i * 0.23, 0.27, 0.85, '#1b4c65')
      box(x, h - 0.43 + i * 0.24, z + 0.46, 1.19 - i * 0.23, 0.041, 0.04, '#83c7ce')
    }
    box(x, h + 0.52, z, 0.026, 0.85, 0.02, '#d6eae8')
    for (const dx of [-0.51, -0.37, 0.37, 0.51]) box(x + dx, 0.34, z + 0.48, 0.031, h - 0.77, 0.04, '#85cbc4')
  }
  const navy = '#13283a'
  for (let i = -1; i <= 1; i++) {
    const x = 5.3 + i * 12
    box(x, -0.8, -11.8, 0.5, 3.25, 0.9, navy)
    box(x, 2.42, -11.8, 0.59, 0.15, 0.97, '#c78041')
    box(x, 2.57, -11.8, 0.23, 0.28, 0.81, navy)
    lamp(x, 2.91, -11.8, 0.72, 0xffb221)
    for (let j = 0; j < 24; j++) {
      const u = x + j * 0.5,
        curve = (v) => 0.98 + 0.045 * (v - x - 6) ** 2
      cable(u, curve(u), u + 0.51, curve(u + 0.51), -11.8, 0.044, navy)
      box(u, 0.8, -11.8, 0.019, curve(u) - 0.8, 0.07, '#123344')
      if (j % 2 === 0) {
        box(u, 0.92, -11.47, 0.065, 0.055, 0.01, '#ffdf80')
        lamp(u, 0.94, -11.35, 0.48, 0xff8d48)
      }
    }
  }
  box(0, 0.66, -11.83, 42, 0.17, 0.68, navy)
  box(0, 0.817, -11.45, 42, 0.027, 0.1, '#ffc675')
  for (let j = 0; j < 54; j++) box(0, -0.16, -1.2 + j * 0.115, 9, 0.16, 0.108, j % 2 ? '#254453' : '#294954')
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.8,
      y = 0.486 + r() * 0.12
    box(x, -0.4, -1.13, 0.097, y + 0.4, 0.097, navy)
    box(x, y, -1.13, 0.11, 0.024, 0.11, '#e79952')
    if (i % 2 === 0) {
      box(x, y, -1.13, 0.052, 0.092, 0.052, '#ffe49c')
      lamp(x, y + 0.053, -1.1, 0.72, 0xff904c)
    }
    for (let j = 0; j < 6; j++)
      cable(
        x + j * 0.133,
        0.39 - 0.053 * Math.sin((j / 6) * Math.PI),
        x + (j + 1) * 0.133,
        0.39 - 0.053 * Math.sin(((j + 1) / 6) * Math.PI),
        -1.13,
        0.013,
        navy,
      )
  }
  // Near dock leaves and luminous seed clusters
  for (let i = 0; i < 1600; i++) {
    const side = r() > 0.5 ? 1 : -1,
      x = side * (1.34 + 1.9 * r()),
      z = r() * 2 - 1
    const h = (0.16 + r() * 0.5) * Math.min(1, Math.abs(x) - 0.67)
    const end = x + (r() - 0.55) * 0.34,
      w = 0.019 + r() * 0.035
    const a = [x, 0, z],
      b = [0.51 * (x + end) - w, h * 0.64, z - 0.04],
      top = [end, h, z + 0.023],
      d = [(x + end) * 0.51 + w, h * 0.61, z - 0.01]
    const c = r() > 0.79 ? '#df6732' : r() > 0.6 ? '#247e75' : '#14515d'
    tri(a, b, top, c, 0.65)
    tri(top, d, a, c, 1.22)
    if (i % 13 === 0) box(end, h, z, 0.026, 0.02, 0.023, '#ffa835')
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })))
  for (const [x, y, z, w, c] of glows) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color: c,
        map: bloomTexture(),
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    )
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(w)
    g.add(sprite)
  }
  return g
}
function water() {
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
 varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      oceanNoise +
      `
 uniform float time;varying vec3 world;
 void main(){
 vec2 p=world.xz;
 float farFog=1.-exp(-abs(p.y)*.095);
 float ripples=waves(vec2(p.x*2.,p.y*16.+time*1.55))*.61+waves(p*vec2(5.,13.)-time*.68)*.39;
 float glint=smoothstep(.52,.87,ripples);
 float moon=exp(-abs(p.x-.27*(3.-p.y)+2.*ripples-1.)*1.98);
 vec3 result=mix(vec3(.014,.096,.148),vec3(.27,.60,.66),farFog*.85);
 result+=(moon*vec3(.96,.75,.39)+vec3(.08,.27,.26))*glint;
 result+=smoothstep(.68,.82,ripples)*vec3(.08,.33,.36);
 gl_FragColor=vec4(result,1.);
 }`,
  })
  const m = new T.Mesh(new T.PlaneGeometry(112, 90), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(0, -0.39, -30.3)
  return m
}
export class Harbor {
  constructor(heroes, bot) {
    this.heroes = heroes
    this.bot = bot
    this.scene = new T.Scene()
    this.scene.fog = new T.FogExp2(0x468ca3, 0.023)
    this.camera = new T.PerspectiveCamera(31, 1, 0.025, 500)
    this.sky = twilight()
    this.sky.material.uniforms.urban.value = 0.44
    this.water = water()
    this.dust = motes(3734, 700, 4.8)
    const a = new T.HemisphereLight(0xf3fbff, 0xbfcada, 1.46),
      b = new T.DirectionalLight(0xffe9cd, 2.0)
    b.position.set(-1.5, 1.8, 2.8)
    const edge = new T.DirectionalLight(0x8fefff, 4.7)
    edge.position.set(1.8, 2.1, -1.96)
    const gold = new T.DirectionalLight(0xffbe76, 2.3)
    gold.position.set(-2, 1.1, -1.75)
    this.scene.add(edge, gold)
    this.scene.add(
      ...this.heroes.map((h) => h.root),
      this.bot.root,
      this.sky,
      this.water,
      pier(),
      this.dust,
      a,
      b,
    )
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.3, 0.65),
      new T.MeshBasicMaterial({ map: bloomTexture(), color: 0x000513, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    this.shadows = this.heroes.map(() => {
      const q = shadow.clone()
      this.scene.add(q)
      return q
    })
  }
  frame(gl, t, dt, model) {
    const { camera: c } = this,
      aspect = innerWidth / innerHeight,
      narrow = aspect < 1
    const viewing = model.active,
      group = !viewing || model.group
    const close = viewing && model.close
    const height = viewing
      ? close
        ? Math.max(0.78, (group ? 1.19 : 0.49) / aspect)
        : Math.max(2.65, (group ? 2.53 : 1.15) / aspect)
      : narrow
        ? Math.max(2.03, 1.46 / aspect)
        : Math.max(1.47, 2.18 / aspect)
    const y = viewing ? (close ? 1.536 : 0.796) : narrow ? 1.87 - height * 0.185 : 1.887 - height * 0.415
    const x = viewing ? 0 : narrow ? height * aspect * 0.048 : height * aspect * 0.186
    const dist = height / (2 * Math.tan((29 * Math.PI) / 360))
    c.fov = 29
    c.aspect = aspect
    c.updateProjectionMatrix()
    c.position.set(0, y - (close ? -0.015 : 0.026), dist)
    c.lookAt(0, y, 0)
    c.updateMatrixWorld()
    this.sky.position.copy(c.position)
    for (const m of [this.sky, this.water, this.dust]) m.material.uniforms.time.value = t
    const rot = viewing ? model.rotation : sinSlow(t) * 0.046 + model.hover * 0.125
    const pose = viewing ? model.pose : 'Idle'
    const offsets = [0, -1, 1],
      gap = close ? 0.381 : viewing ? 0.773 : narrow ? 0.496 : 0.591
    for (let i = 0; i < this.heroes.length; i++) {
      const a = this.heroes[i],
        d = group ? offsets[i] : 0
      const px = x + d * gap
      const pz = group ? (viewing ? (close && !d ? 0.069 : d ? -0.015 : 0) : d ? -0.496 : 0.084) : 0
      const turn = rot + (group ? -d * 0.1 : 0) - (viewing ? 0 : 0.19)
      a.root.visible = group || model.index === i
      this.shadows[i].visible = a.root.visible
      if (!a.root.visible) continue
      a.show({ x: px, z: pz, yaw: Math.PI - turn }, dt, pose, pose === 'Walk' ? 1.17 : 1, 0, 0, 1)
      this.shadows[i].position.set(px, 0.002, pz)
    }
    this.bot.root.visible = !viewing
    if (!viewing)
      this.bot.show(
        { x: x + (narrow ? -0.33 : -0.48), z: 0.365, yaw: Math.PI - 0.18 + 0.18 * Math.sin(t * 0.8) },
        dt,
        'Happy',
        1.12,
        (narrow ? 0.959 : 0.66) + 0.042 * Math.sin(t * 1.85),
        0,
        narrow ? 0.336 : 0.49,
      )
    gl.render(this.scene, c)
  }
}
function sinSlow(t) {
  return Math.sin(t * 0.72)
}
