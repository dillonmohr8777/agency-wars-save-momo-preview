// The playable Momo rig takes the foreground. The river is a Cycles plate of our skyline.
import * as T from '../vendor/three.js'
import { createMomo } from './momo.js'
import { random } from './city.js'

function sunsetProbe() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const p = c.getContext('2d')
  const sky = p.createLinearGradient(0, 0, 0, 256)
  for (const [y, v] of [
    [0, '#395d96'],
    [0.37, '#82adcf'],
    [0.48, '#ffd5a3'],
    [0.54, '#925d4e'],
    [0.62, '#263755'],
    [1, '#102437'],
  ])
    sky.addColorStop(y, v)
  p.fillStyle = sky
  p.fillRect(0, 0, 512, 256)
  p.fillStyle = '#fff4df'
  p.fillRect(62, 55, 68, 44)
  p.fillRect(190, 40, 20, 101)
  p.fillRect(397, 40, 17, 88)
  const map = new T.CanvasTexture(c)
  map.mapping = T.EquirectangularReflectionMapping
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Two bias-cut tails on the rescue collar. A traveling wave lags farther from the knot.
function streamer(parent, short) {
  const geo = new T.BufferGeometry(),
    pos = [],
    colors = [],
    indices = []
  const n = 40
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j < 4; j++) {
      pos.push(0, 0, 0)
      const color = new T.Color(
        i === 33 || i === 35 ? 0xffdd75 : j === 0 ? 0xaa220b : j === 3 ? 0xff9a19 : 0xff4a08,
      )
      colors.push(color.r, color.g, color.b)
      const v = i * 4 + j
      if (i < n && j < 3) indices.push(v, v + 4, v + 1, v + 1, v + 4, v + 5)
    }
  }
  const attr = new T.Float32BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', attr)
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.86 }),
  )
  mesh.frustumCulled = false
  parent.add(mesh)
  return (t) => {
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < 4; j++) {
        const s = j / 3 - 0.5,
          u = i / n - (i === n && j > 0 && j < 3 ? 0.042 : 0)
        const x = u * (short ? 0.55 : 0.91),
          phase = 11 * x - t * 4.3 + (short ? 0.7 : 0)
        const billow = Math.sin(phase) * 0.067 * Math.min(1, x * 3.1)
        const twist = Math.sin(phase * 0.68 + 0.8) * 0.87
        const w = (short ? 0.068 : 0.098) * (0.64 + 0.42 * u)
        attr.setXYZ(
          i * 4 + j,
          0.046 + 0.8 * x,
          0.409 - x * (short ? 0.52 : 0.29) + billow + s * w * Math.cos(twist),
          -0.085 - x * 0.65 + s * w * Math.sin(twist) + 0.019 * Math.sin(s * 3.14 + phase) * u,
        )
      }
    attr.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function wind(scene) {
  const g = new T.BufferGeometry(),
    data = [],
    rng = random(54)
  for (let i = 0; i < 135; i++) data.push(rng(), rng(), rng())
  g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying float alpha;
      void main(){
        float f=fract(position.x+time*.09*(1.+position.z));
        vec3 point=vec3(3.2*f-1.6,(position.y-.5)*1.9-.4*f+.1*sin(12.*f),position.z*1.8-1.65);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
        gl_PointSize=1.+pow(position.z,5.)*6.;
        alpha=sin(3.14159*f)*(.33+.43*sin(time*2.+position.y*145.));
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(1.,.87,.63,max(0.,alpha)*(1.-smoothstep(.18,.49,length(gl_PointCoord-.5))));
      }`,
  })
  const specks = new T.Points(g, mat)
  specks.frustumCulled = false
  scene.add(specks)
  return mat.uniforms.time
}

export class Opening {
  constructor() {
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(34, 1, 0.025, 30)
    this.bot = createMomo()
    this.pivot = new T.Group()
    this.pivot.add(this.bot.root)
    this.scene.add(this.pivot)
    const cloth = this.bot.root.getObjectByName('Gimbal')
    this.tails = [streamer(cloth, false), streamer(cloth, true)]
    this.scene.environment = sunsetProbe()
    this.scene.environmentIntensity = 0.72
    this.scene.add(new T.HemisphereLight(0xe9f3ff, 0xe3b1ab, 1.13))
    const key = (color, intensity, x, y, z) => {
      const light = new T.DirectionalLight(color, intensity)
      light.position.set(x, y, z)
      this.scene.add(light)
    }
    key(0xfff2dc, 1.7, 3, 6, 4)
    key(0xb1e6ff, 2.4, 4, 1, -2)
    key(0xffb457, 6.5, -3, 2, -3)
    this.air = wind(this.scene)
    this.scene.background = new T.Color(0x375376)
    this.plate = new T.TextureLoader().load('./assets/cinema/river.webp', (map) => {
      map.colorSpace = T.SRGBColorSpace
      if (!this.night) this.scene.background = map
    })
    this.turn = 0
    this.showingMovie = false
    this.waveUntil = 0
  }
  pause() {
    this.linger = 0
    this.movie?.pause()
    this.showingMovie = false
  }
  backdrop(model, dt) {
    if (model.night && !this.night) {
      this.night = new T.TextureLoader().load('./assets/cinema/midnight.webp', (map) => {
        map.colorSpace = T.SRGBColorSpace
      })
    }
    // The first paint and controls never wait on the heavier river loop.
    // Only decode it after the player stays on a full-graphics title.
    const clip = model.night ? './assets/cinema/midnight.mp4' : './assets/cinema/river.mp4'
    this.linger = (this.linger || 0) + dt
    if (this.movie && clip !== this.source) {
      this.pause()
      this.motionMap.dispose()
      this.movie.removeAttribute('src')
      this.movie.load()
      this.movie = this.motionMap = null
    }
    if (model.motion && this.failedMovie !== clip && (this.movie || this.linger > 2.5)) {
      if (!this.movie) {
        const video = document.createElement('video')
        if (!video.canPlayType('video/mp4')) {
          this.failedMovie = clip
          return model.night && this.night?.image ? this.night : this.plate
        }
        video.defaultMuted = video.muted = video.loop = video.playsInline = true
        video.disablePictureInPicture = true
        video.addEventListener(
          'error',
          () => {
            if (video === this.movie) this.failedMovie = clip
          },
          { once: true },
        )
        video.src = this.source = clip
        this.movie = video
        this.motionMap = new T.VideoTexture(video)
        this.motionMap.colorSpace = T.SRGBColorSpace
      }
      if (!this.showingMovie) {
        const video = this.movie
        this.showingMovie = true
        video.play().catch(() => {
          if (this.showingMovie && video === this.movie) this.failedMovie = clip
        })
      }
    } else if (this.showingMovie) this.pause()
    if (this.showingMovie && this.movie.readyState >= 2) return this.motionMap
    if (model.night && this.night?.image) return this.night
    return this.plate
  }
  frame(gl, t, dt, model) {
    const ar = innerWidth / innerHeight,
      phone = ar < 0.85
    const cam = this.camera
    const w = phone ? 0.52 : ar < 1.25 ? 0.714 : 0.722
    const h = phone ? 0.265 : 0.466
    const scale = phone
      ? Math.min(innerHeight < 650 ? 0.29 : 0.327, ar * 0.825)
      : Math.min(innerHeight < 500 ? 0.59 : 0.663, ar * 0.54)
    cam.aspect = ar
    cam.position.set(0, 0, 1 / (2 * Math.tan((cam.fov * Math.PI) / 360)))
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      (0.5 - w) * innerWidth,
      (0.5 - h) * innerHeight,
      innerWidth,
      innerHeight,
    )
    const plate = this.backdrop(model, dt)
    if (plate.image) {
      this.scene.background = plate
      const ratio =
        (plate.image.videoWidth || plate.image.width) / (plate.image.videoHeight || plate.image.height) / ar
      plate.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio))
      plate.offset.set(
        (1 - plate.repeat.x) * (phone ? 0.59 : 0.48),
        (1 - plate.repeat.y) * (phone ? 0.27 : 0.57),
      )
    }
    this.turn += ((dt ? model.hover : 0) - this.turn) * (1 - Math.exp(-dt * 4.3))
    if (model.salute) {
      if (dt) this.waveUntil = t + 2.1
      model.salute = false
    }
    const wave = t < this.waveUntil || (t > 1.1 && t < 2.8) || t % 14 > 12.4
    this.bot.show({ x: 0, z: 0, yaw: Math.PI }, dt, wave ? 'FlyGreet' : 'FlyHappy', 1, -0.59)
    this.pivot.rotation.set(
      0.035 + 0.035 * Math.sin(t * 1.53),
      -0.31 + 0.19 * this.turn + 0.076 * Math.sin(t * 1.04),
      0.132 + 0.045 * Math.sin(t * 1.48) - this.turn * 0.064,
    )
    this.pivot.position.set(0.014 * Math.sin(0.91 * t), 0.009 * Math.sin(t * 2), 0)
    this.pivot.scale.setScalar(scale)
    for (const update of this.tails) update(t)
    this.air.value = t
    gl.render(this.scene, cam)
  }
}
