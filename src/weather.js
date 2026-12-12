import * as T from '../vendor/three.js'
import { random } from './city.js'

export const mirror = { value: null },
  mirrorProjection = { value: new T.Matrix4() },
  wet = { value: 0 }
export class Weather {
  constructor(scene) {
    this.frame = 0
    const vertices = [],
      randomFloat = random(35671)
    for (let i = 0; i < 2400; i++) {
      const x = randomFloat() * 48 - 24,
        z = randomFloat() * 48 - 24,
        h = randomFloat() * 18
      vertices.push(x, h, z, x + 0.063, h + 0.52, z + 0.017)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    this.seconds = { value: 0 }
    const rain = new T.ShaderMaterial({
      uniforms: { clock: this.seconds },
      vertexShader: `uniform float clock; varying float weight;
    void main(){
     vec3 p=position;
     float u=position.x-position.y*.063/.52;
     p.y=mod(position.y-clock*13.,18.)-5.;
     p.x+=sin(clock*.51+u*.2)*.37+p.y*.096;
     vec4 mv=modelViewMatrix*vec4(p,1.);
     weight=.25*smoothstep(1.,4.,-mv.z)*(1.-smoothstep(14.,24.,-mv.z));
     gl_Position=projectionMatrix*mv;
    }`,
      fragmentShader: 'varying float weight;void main(){gl_FragColor=vec4(.64,.83,1.,weight);}',
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    })
    this.drops = new T.LineSegments(geo, rain)
    this.drops.visible = false
    this.drops.frustumCulled = false
    this.beam = new T.SpotLight(0xffedd1, 0, 36, 0.52, 0.72, 1.55)
    this.rear = new T.PointLight(0xff1909, 0, 4.5, 1.85)
    this.beam.position.y = 1
    scene.add(this.drops, this.beam, this.beam.target, this.rear)
    this.camera = new T.PerspectiveCamera()
    this.aim = new T.Vector3()
  }
  clear() {
    wet.value = 0
    this.drops.visible = false
    this.beam.intensity = 0
    this.rear.intensity = 0
  }
  draw(world, s, ground, settings) {
    const { camera: c, gl, scene } = world
    const p = s.p,
      downpour = s.condition === 2
    this.clear()
    c.layers.enable(1)
    if (!downpour) return
    this.drops.position.copy(c.position)
    this.drops.visible = !settings.still
    this.seconds.value = s.t
    const a = Math.sin(p.yaw),
      b = -Math.cos(p.yaw)
    if (s.car) {
      this.beam.position.set(p.x + a * 2.1, ground + 0.89, p.z + b * 2.1)
      this.beam.target.position.set(p.x + a * 13, ground - 0.41, p.z + b * 13)
      this.beam.intensity = 156
      this.rear.position.set(p.x - a * 2.51, ground + 0.65, p.z - b * 2.51)
      this.rear.intensity = p.braking ? 7 : 1.35
    }
    if (s.flying && p.alt > 52) return
    if (!this.reflection) {
      const w = world.small ? 384 : 720
      this.reflection = new T.WebGLRenderTarget(w, w, { depthBuffer: true })
      mirror.value = this.reflection.texture
    }
    if (!world.small || this.frame++ % 2 === 0) {
      const reflected = this.camera
      reflected.projectionMatrix.copy(c.projectionMatrix)
      reflected.projectionMatrixInverse.copy(c.projectionMatrixInverse)
      reflected.position.copy(c.position)
      reflected.position.y = 2 * (ground + 0.086) - c.position.y
      c.getWorldDirection(this.aim)
      this.aim.y *= -1
      reflected.up.set(0, -1, 0)
      reflected.lookAt(this.aim.add(reflected.position))
      reflected.updateMatrixWorld()
      mirrorProjection.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse)
      const prev = gl.getRenderTarget()
      const shadows = gl.shadowMap.autoUpdate
      gl.shadowMap.autoUpdate = false
      try {
        gl.setRenderTarget(this.reflection)
        gl.render(scene, reflected)
      } finally {
        gl.setRenderTarget(prev)
        gl.shadowMap.autoUpdate = shadows
      }
    }
    wet.value = 1
  }
}
