// Combat ink. All motion is in metres and seconds, in the same space as the
// fighters. The two dynamic batches are shared by every player and opponent.
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Uint16BufferAttribute,
  Vector3 as V,
} from '../vendor/three.js'
import { strikeBones } from './movement.js'

const tau = Math.PI * 2
const clamp = (x) => Math.min(1, Math.max(0, x))
const fade = (t) => 1 - t * t * (3 - 2 * t)
const tint = (n) => new Color(n)
const sun = tint(0xffae24),
  ember = tint(0xff561b),
  lemon = tint(0xffe68e)
const mint = tint(0x21f3dc),
  blue = tint(0x149aff),
  ice = tint(0x9afaff)
const white = tint(0xfff8df),
  red = tint(0xff342a),
  ink = tint(0x061732)
const sand = tint(0xe1c6a0)
const axisX = new V(1, 0, 0),
  axisZ = new V(0, 0, 1)
const SASH = 0,
  GLOW = 1,
  GLINT = 2,
  DUST = 3,
  BOT = 4,
  SOLID = 5,
  AURA = 6

// A signed curve specifies which side of the fighter the striking limb travels
// through. Rise bends an aerial move in the vertical plane.
const style = (color, edge, curve, rise, weight) => ({ color, edge, curve, rise, weight })
// Simulation contacts are expressed from the middle of the torso. Raise or
// lower the small visual accent to the height of the authored strike.
const impactLift = {
  Jab: 0.37,
  Cross: 0.34,
  Hook: 0.32,
  Roundhouse: 0.15,
  Uppercut: 0.39,
  SkyKick: -0.4,
  Meteor: -0.2,
  Rush: 0.19,
  Breaker: 0.22,
  Counter: 0.36,
}
const styles = {
  Jab: style(sun, lemon, -0.26, 0.08, 0.62),
  Cross: style(ember, lemon, 0.36, 0.11, 0.82),
  Hook: style(ember, lemon, -0.65, 0.15, 1.07),
  Roundhouse: style(sun, white, 0.73, 0.15, 1.23),
  Uppercut: style(blue, ice, 0.26, -0.69, 1.06),
  SkyKick: style(mint, ice, -0.88, 0.49, 1.19),
  Meteor: style(ember, lemon, 0.2, 0.47, 1.24),
  Rush: style(blue, ice, 0.16, 0.05, 0.81),
  Breaker: style(ember, lemon, -0.64, 0.27, 1.12),
  Counter: style(mint, white, 0.52, -0.13, 1.17),
  Nova: style(blue, ice, 0, 0, 1.56),
  Pulse: style(mint, ice, 0, 0, 0.93),
  Slip: style(blue, mint, -0.59, 0.04, 0.73),
  Parry: style(mint, white, 0, 0, 0.94),
  Hurt: style(red, lemon, 0, 0, 0.85),
  KO: style(ember, lemon, 0, 0, 1.41),
}

const vertexShader = `
  attribute vec3 tint;
  attribute vec4 brush;
  varying vec4 stroke;
  varying vec3 pigment;
  void main() {
    pigment=tint;
    stroke=brush;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`
const fragmentShader = `
  varying vec4 stroke;
  varying vec3 pigment;
  float rounded(vec2 p,vec2 b,float r){
    vec2 d=abs(p)-b+r;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
  }
  float inside(float d){return 1.-smoothstep(-.014,.014,d);}
  void main(){
    vec2 p=vec2(stroke.x*2.-1.,stroke.y);
    float mode=stroke.z,alpha=stroke.w;
    vec3 color=pigment;
    if(mode<.5){
      // Off-centre, hot leading edge and a fine second bristle.
      float q=stroke.y*.5+.5;
      float rim=1.-smoothstep(.015,.079,abs(q-.85));
      color=mix(color,vec3(1.,.97,.79),rim*.92);
      alpha*=smoothstep(.01,.66,q)*(1.-smoothstep(.91,1.,q));
      alpha*=.35+.65*smoothstep(.018,.045,abs(q-.49-.11*sin(3.14*stroke.x)));
    }else if(mode<1.5){
      float a=max(0.,1.-length(p));
      alpha*=a*a*(.4+1.6*a);
    }else if(mode<2.5){
      vec2 d=abs(p);
      float r=length(d);
      float ray=1.-smoothstep(.0,.069,min(d.x,d.y)*(.3+2.*r));
      alpha*=min(1.,(1.-smoothstep(.0,.43,r))+ray*(1.-smoothstep(.0,1.,r)));
    }else if(mode<3.5){
      float r=length(p)+.055*sin(9.*p.x+1.)*cos(12.*p.y);
      alpha*=1.-smoothstep(.14,.97,r);
    }else if(mode<4.5){
      // Momo's helmet, antenna, earpieces, eyes and grin. No texture requests.
      vec2 q=p+vec2(0.,.075);
      float shell=rounded(q,vec2(.74,.52),.41);
      float visor=rounded(q,vec2(.63,.414),.328);
      float side=rounded(vec2(abs(q.x)-.756,q.y),vec2(.097,.21),.086);
      float rod=rounded(q-vec2(0.,.636),vec2(.035,.16),.028);
      float tip=length(q-vec2(0.,.833))-.108;
      float eyes=rounded(vec2(abs(q.x)-.27,q.y-.048),vec2(.065,.132),.061);
      float smile=max(abs(q.y+.129-2.9*q.x*q.x)-.026,abs(q.x)-.113);
      alpha*=inside(min(min(shell,side),min(rod,tip)));
      color=mix(pigment,vec3(.002,.022,.075),inside(visor));
      color=mix(color,vec3(1.,.45,.012),inside(tip));
      color=mix(color,vec3(.61,1.,1.),inside(min(eyes,smile)));
    }else if(mode>5.5){
      alpha*=pow(max(0.,1.-abs(stroke.y)),1.78);
    }else{
      alpha*=1.-smoothstep(.79,1.,abs(stroke.y));
    }
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`

class Batch {
  constructor(scene, max, additive) {
    this.max = max
    const geometry = new BufferGeometry()
    const index = new Uint16Array(max * 6)
    for (let i = 0; i < max; i++) {
      const a = i * 4
      index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], i * 6)
    }
    geometry.setIndex(new Uint16BufferAttribute(index, 1))
    const attr = (name, size) => {
      const buffer = new Float32BufferAttribute(max * 4 * size, size).setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, buffer)
      return buffer
    }
    this.pos = attr('position', 3)
    this.rgb = attr('tint', 3)
    this.uv = attr('brush', 4)
    this.attributes = [this.pos, this.rgb, this.uv]
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    })
    material.forceSinglePass = true
    if (additive) material.blending = AdditiveBlending
    this.mesh = new Mesh(geometry, material)
    this.mesh.name = additive ? 'Contact light' : 'Combat ink'
    this.mesh.renderOrder = additive ? 9 : 8
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    this.count = 0
    scene.add(this.mesh)
  }

  // Two edges of a tapered strip. Edges are reused at the next joint so that
  // a rapidly changing camera angle never tears the stroke into separate quads.
  strip(a, b, l, r, c, alpha, mode = SOLID, u = 0, v = 1) {
    if (this.count >= this.max || alpha < 0.008) return
    const i = this.count++ * 4
    this.pos.setXYZ(i, a.x - l.x, a.y - l.y, a.z - l.z)
    this.pos.setXYZ(i + 1, a.x + l.x, a.y + l.y, a.z + l.z)
    this.pos.setXYZ(i + 2, b.x - r.x, b.y - r.y, b.z - r.z)
    this.pos.setXYZ(i + 3, b.x + r.x, b.y + r.y, b.z + r.z)
    for (let j = i; j < i + 4; j++) this.rgb.setXYZ(j, c.r, c.g, c.b)
    this.uv.setXYZW(i, u, -1, mode, alpha)
    this.uv.setXYZW(i + 1, u, 1, mode, alpha)
    this.uv.setXYZW(i + 2, v, -1, mode, alpha)
    this.uv.setXYZW(i + 3, v, 1, mode, alpha)
  }

  upload() {
    this.mesh.visible = this.count > 0
    if (!this.count) return
    this.mesh.geometry.setDrawRange(0, this.count * 6)
    for (const attr of this.attributes) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, this.count * 4 * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}

const pool = (n, create) => Array.from({ length: n }, create)
const trail = () => ({ n: 0, points: pool(18, () => new V()), times: new Float32Array(18) })
const streetHeight = (p) =>
  Math.abs(p.x - 82 * Math.round(p.x / 82)) > 7.5 && Math.abs(p.z - 82 * Math.round(p.z / 82)) > 7.5
    ? 0.19
    : 0.055

export class Impacts {
  constructor(scene) {
    this.ink = new Batch(scene, 1100, false)
    this.light = new Batch(scene, 1152, true)
    this.hits = pool(18, () => ({ pos: new V(), from: new V() }))
    this.motes = pool(160, () => ({ pos: new V(), vel: new V() }))
    this.trails = [trail(), trail()]
    this.joints = new WeakMap()
    this.path = pool(26, () => new V())
    this.side = pool(26, () => new V())
    this.right = new V()
    this.up = new V()
    this.eye = new V()
    this.a = new V()
    this.b = new V()
    this.l = new V()
    this.r = new V()
    this.point = new V()
    this.origin = new V()
    this.end = new V()
    this.step = new V()
    this.rollFrom = new V()
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    this.seed = 73
    this.clear()
  }

  clear() {
    for (const b of [this.ink, this.light]) {
      b.count = 0
      b.mesh.visible = false
    }
    for (const hit of this.hits) hit.active = false
    for (const mote of this.motes) mote.active = false
    this.trails[0].n = this.trails[1].n = 0
    this.next = this.particle = this.clock = this.distance = this.rolling = 0
    this.strike = this.player = this.wave = null
    this.air = false
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  event(e) {
    if (e.type !== 'impact' || !Number.isFinite(e.x) || !Number.isFinite(e.z)) return
    // The simulation emits a contact followed by a KO at that same point.
    // Merge them before the first draw to avoid two separate bursts of light.
    if (e.move === 'KO' && this.next) {
      const last = this.hits[(this.next - 1) % this.hits.length]
      if (last.active && last.first && last.pos.x === e.x && last.pos.z === e.z) {
        last.finish ||= !!e.finish
        last.kill = true
        last.life = 0.64
        return
      }
    }
    if (e.move === 'Nova') {
      // One circular blast per activation, then one flinch at each target.
      if (!this.wave?.active || this.wave.age > 0.23) {
        this.wave = this.queue(e, 'Nova')
        this.wave.pos.copy(this.wave.from)
        this.wave.floor = streetHeight(this.wave.pos)
        this.wave.finish = false
      }
      if (Math.hypot(this.wave.pos.x - e.x, this.wave.pos.z - e.z) > 0.01) this.queue(e, 'Pulse')
    } else this.queue(e, Object.hasOwn(styles, e.move) ? e.move : 'Jab')
  }

  queue(e, move) {
    const h = this.hits[this.next++ % this.hits.length]
    h.active = h.first = true
    h.move = move
    h.style = styles[move]
    h.anchored = false
    h.finish = !!e.finish
    h.kill = move === 'KO'
    h.power = Number.isFinite(e.power) ? clamp(e.power) : 0.55
    h.age = 0
    h.yaw = e.yaw || 0
    h.pos.set(e.x, e.y ?? 1.1, e.z)
    h.from.set(e.fromX ?? e.x, e.fromY ?? 1.1, e.fromZ ?? e.z)
    h.floor = streetHeight(h.pos)
    h.angle = this.random() * tau
    h.life = move === 'Nova' ? 0.78 : h.finish || h.kill ? 0.64 : 0.3 + 0.16 * h.power
    return h
  }

  // Oriented billboards preserve the footprint at oblique chase-camera angles.
  stamp(batch, pos, w, h, rot, c, alpha, mode, lift = 0) {
    const cos = Math.cos(rot),
      sin = Math.sin(rot)
    const l = this.l
      .copy(this.right)
      .multiplyScalar(cos * w)
      .addScaledVector(this.up, sin * w)
    const r = this.r
      .copy(this.up)
      .multiplyScalar(cos * h)
      .addScaledVector(this.right, -sin * h)
    this.a.copy(pos).addScaledVector(this.eye, lift).sub(l)
    this.b.copy(pos).addScaledVector(this.eye, lift).add(l)
    batch.strip(this.a, this.b, r, r, c, alpha, mode)
  }

  stroke(batch, start, end, width, color, alpha, endWidth = 0) {
    const l = this.l.subVectors(end, start).cross(this.eye).normalize()
    const r = this.r.copy(l).multiplyScalar(endWidth)
    batch.strip(start, end, l.multiplyScalar(width), r, color, alpha)
  }

  // A broken, tapered annulus. Floor ripples and vertical guard arcs both
  // use explicit bases, which keeps them round in world space.
  ring(batch, center, radius, width, color, alpha, start, sweep, xAxis, yAxis, pieces) {
    if (alpha < 0.01 || radius < 0.01) return
    const a = this.a,
      b = this.b,
      l = this.l,
      r = this.r
    const open = Math.abs(sweep) < tau - 0.001
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces,
        theta = start + sweep * t
      r.copy(xAxis).multiplyScalar(Math.cos(theta)).addScaledVector(yAxis, Math.sin(theta))
      b.copy(center).addScaledVector(r, radius)
      r.multiplyScalar(width * (open ? Math.sin(t * Math.PI) : 1))
      if (i) batch.strip(a, b, l, r, color, alpha, width > 0.17 ? AURA : SOLID)
      a.copy(b)
      l.copy(r)
    }
  }

  ribbon(path, n, width, color, alpha, offset = 0) {
    if (alpha < 0.025 || n < 2) return
    const normal = this.side
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const d = normal[i]
        .subVectors(path[Math.min(i + 1, n - 1)], path[Math.max(i - 1, 0)])
        .cross(this.eye)
        .normalize()
      if (i && d.dot(normal[i - 1]) < 0) d.negate()
      d.multiplyScalar(width * Math.max(0.025, Math.sin(Math.PI * t ** 1.36) ** 0.78))
    }
    for (let i = 1; i < n; i++) {
      const j = i - 1,
        u = j / (n - 1),
        v = i / (n - 1)
      const a = this.a.copy(path[j]).addScaledVector(normal[j], offset)
      const b = this.b.copy(path[i]).addScaledVector(normal[i], offset)
      this.ink.strip(a, b, normal[j], normal[i], color, alpha, SASH, u, v)
      this.l.copy(normal[j]).multiplyScalar(1.65)
      this.r.copy(normal[i]).multiplyScalar(1.65)
      this.light.strip(a, b, this.l, this.r, color, alpha * 0.28, SASH, u, v)
    }
  }

  dust(pos, scale, count) {
    for (let i = 0; i < count; i++) {
      const p = this.motes[this.particle++ % this.motes.length]
      const a = (tau * (i + this.random())) / count,
        speed = (0.37 + this.random() * 1.52) * scale
      p.active = p.dust = true
      p.age = 0
      p.pos.set(pos.x, (this.arena ? 0.02 : streetHeight(pos)) + 0.015, pos.z)
      p.vel.set(Math.sin(a) * speed, this.random() * 0.47, Math.cos(a) * speed)
      p.life = 0.26 + this.random() * 0.34
      p.size = (0.13 + this.random() * 0.18) * scale
      p.spin = a
    }
  }

  burst(h) {
    const { move, style, power, finish, yaw, pos } = h
    const nova = move === 'Nova',
      slip = move === 'Slip'
    const n = nova ? 32 : finish ? 24 : slip ? 7 : 8 + Math.floor(power * 9)
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (let i = 0; i < n; i++) {
      const p = this.motes[this.particle++ % this.motes.length]
      const theta = h.angle + i * 2.39996 + 0.24 * this.random()
      const side = Math.cos(theta),
        y = Math.sin(theta)
      const speed = (0.42 + this.random() * 0.84) * (4.7 + power * 5.3 + (finish ? 3 : 0))
      const forward = (move === 'Parry' ? -0.3 : 0.32) + this.random() * 0.55
      p.active = true
      p.dust = false
      p.age = 0
      p.floor = h.floor
      p.pos.copy(pos)
      if (nova) {
        p.vel.set(side, 0.06 + 0.39 * this.random(), y)
      } else {
        const rise = move === 'Uppercut' ? 0.68 : move === 'Meteor' ? -0.44 : 0.065
        p.vel.set(side * c + s * forward, y * 0.79 + rise, side * s - c * forward)
      }
      p.vel.multiplyScalar(speed)
      p.pos.addScaledVector(p.vel, 0.013)
      p.color = i % 4 === 0 ? white : i % 2 ? style.color : style.edge
      p.size = (0.012 + this.random() * 0.018) * (finish ? 1.4 : 1)
      p.life = 0.2 + this.random() * (0.2 + power * 0.18 + (finish ? 0.26 : 0))
      p.bounced = false
    }
    if (nova || finish || h.kill || move === 'Meteor') this.dust(pos, nova ? 2.5 : 1.8, 10)
  }

  particles(dt) {
    for (const p of this.motes) {
      if (!p.active) continue
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) {
        p.active = false
        continue
      }
      const drag = p.dust ? 2.3 : 3.36
      p.pos.addScaledVector(p.vel, (1 - Math.exp(-drag * dt)) / drag)
      p.vel.multiplyScalar(Math.exp(-drag * dt))
      if (p.dust) {
        const size = p.size * (0.34 + t)
        this.stamp(this.ink, p.pos, size, size * 0.68, p.spin + t, sand, 0.26 * (1 - t), DUST)
        continue
      }
      p.vel.y -= 10.2 * dt
      if (p.pos.y < p.floor) {
        if (p.bounced) {
          p.active = false
          continue
        }
        p.pos.y = p.floor
        p.vel.y = Math.abs(p.vel.y) * 0.36
        p.bounced = true
      }
      const a = fade(t),
        w = p.size * (1 - t)
      this.end.copy(p.pos).addScaledVector(p.vel, -(0.026 + 0.036 * a))
      this.stroke(this.ink, p.pos, this.end, w, p.color, a)
      this.stroke(this.light, p.pos, this.end, w * 0.64, white, 0.73 * a)
      this.stamp(this.light, p.pos, w * 4.7, w * 4.7, 0, p.color, 0.63 * a, GLOW)
    }
  }

  contact(h, strike) {
    const { move, pos, from } = h
    if (!Object.hasOwn(impactLift, move)) return
    pos.y = Math.max(h.floor + 0.12, pos.y + impactLift[move])
    if (move === 'Meteor') {
      from.copy(pos)
      from.y += 0.59
      from.x -= Math.sin(h.yaw) * 0.23
      from.z += Math.cos(h.yaw) * 0.23
      h.anchored = true
    } else if (strike?.move === move && this.trails[0].n) {
      const track = this.trails[0]
      // Connect energy to the knuckle/ankle at impact, not to the fighter's
      // centre. The final short segment carries the motion into the rival.
      from.copy(track.points[track.n - 1])
      h.anchored = true
    }
  }

  // Fast motion can skip the impact pose altogether. Preserve the short
  // follow-through from the authoritative contact, even at 15 FPS.
  swing(h) {
    const { from, pos, yaw, style, move } = h
    const t = h.age / (0.14 + 0.075 * style.weight)
    if (!style.curve || t >= 1 || from.distanceToSquared(pos) < 0.035) return
    const x = Math.cos(yaw),
      z = Math.sin(yaw)
    const span = Math.min(2.65, from.distanceTo(pos))
    const flex = h.anchored ? 0.28 : 1
    const start = Math.min(0.89, t * 0.92)
    for (let i = 0; i <= 16; i++) {
      const u = start + ((1.11 - start) * i) / 16
      const bend = Math.sin(u * Math.PI) * style.curve * Math.min(span, 1.3) * flex
      const p = this.path[i].copy(from).lerp(pos, u)
      p.x += x * bend
      p.z += z * bend
      p.y = Math.max(h.floor, p.y + Math.sin(u * Math.PI) * style.rise * flex)
    }
    const w = style.weight * Math.min(0.118, span * 0.22) * (1 - 0.61 * t)
    this.ribbon(this.path, 17, w, style.color, 0.95 * fade(t))
    if (style.weight > 0.94 || move === 'Rush')
      this.ribbon(this.path, 17, w * 0.19, style.edge, 0.85 * fade(t), -4.38)
  }

  shock(h, still) {
    const { pos, age, style, finish, move, power } = h
    const t = clamp(age / h.life)
    const nova = move === 'Nova',
      parry = move === 'Parry',
      slip = move === 'Slip'
    const radius = (finish ? 0.67 : h.kill ? 0.52 : 0.31 + 0.16 * power) * style.weight
    const q = this.origin.copy(pos).addScaledVector(this.eye, 0.34)
    if (still) {
      this.stamp(this.ink, q, 0.27, 0.27, 0, style.edge, 0.8 * fade(t), nova ? BOT : GLINT)
      return
    }
    const out = 1 - (1 - t) ** 3
    const flash = fade(clamp(age / (finish ? 0.29 : 0.18)))
    if (nova) {
      this.point.set(pos.x, h.floor + 0.017, pos.z)
      const distance = 0.46 + 5.85 * (1 - (1 - t) ** 2)
      this.ring(
        this.ink,
        this.point,
        distance,
        0.052 + 0.039 * (1 - out),
        mint,
        0.78 * fade(t),
        0,
        tau,
        axisX,
        axisZ,
        56,
      )
      this.ring(
        this.light,
        this.point,
        distance * 0.988,
        0.26,
        blue,
        0.53 * fade(t),
        0,
        tau,
        axisX,
        axisZ,
        56,
      )
      for (let i = 0; i < 5; i++) {
        const arc = h.angle + (i * tau) / 5 + out * 1.9
        this.point.y = h.floor + 0.14 + Math.sin(Math.PI * t) * (0.42 + 0.09 * i)
        this.ring(this.ink, this.point, distance * 0.81, 0.069, ice, fade(t), arc, 0.91, axisX, axisZ, 11)
        this.ring(
          this.light,
          this.point,
          distance * 0.84,
          0.13,
          mint,
          0.58 * fade(t),
          arc,
          1.22,
          axisX,
          axisZ,
          11,
        )
      }
      // The orbiting character stays unobstructed. Project the helmet
      // insignia onto the mat and orient its antenna away from the viewer.
      const badge = 0.42 + 0.66 * out
      this.point.set(pos.x, h.floor + 0.019, pos.z)
      this.l.set(this.right.x, 0, this.right.z).normalize().multiplyScalar(badge)
      this.r.set(this.l.z, 0, -this.l.x)
      this.a.copy(this.point).sub(this.l)
      this.b.copy(this.point).add(this.l)
      this.ink.strip(this.a, this.b, this.r, this.r, ice, 0.75 * fade(t), BOT)
    } else if (slip) {
      // The pulse is left where the opposing strike missed, while the
      // fighter's ribbons travel along their actual evasion vector.
      this.stamp(this.light, q, 0.68, 0.68, h.angle, ice, 0.8 * fade(t), GLINT)
      this.ring(this.light, q, 0.32 + out * 0.62, 0.064, mint, fade(t), out * 3, 4.6, this.right, this.up, 21)
      return
    } else if (parry) {
      const w = (0.35 + 0.57 * out) * (0.42 + 0.6 * power)
      this.ring(
        this.ink,
        q,
        w,
        0.056 * (1 - t),
        mint,
        fade(t),
        Math.PI / 4 + out * 0.5,
        tau,
        this.right,
        this.up,
        4,
      )
      for (let i = 0; i < 3; i++)
        this.ring(
          this.light,
          q,
          1.07 * w,
          0.055,
          ice,
          fade(t),
          out * 1.6 + (i * tau) / 3,
          1.8,
          this.right,
          this.up,
          10,
        )
    } else this.swing(h)

    if (finish || h.kill || move === 'Meteor' || move === 'Uppercut' || move === 'Breaker') {
      this.point.set(pos.x, h.floor, pos.z)
      const r = 0.27 + out * (finish ? 2.52 : 1.21)
      for (let i = 0; i < 3; i++) {
        const phase = h.angle + (i * tau) / 3 + out * 0.34
        this.ring(this.ink, this.point, r, 0.056, style.color, fade(t), phase, 1.7, axisX, axisZ, 13)
        this.ring(
          this.light,
          this.point,
          r * 1.035,
          0.036,
          style.edge,
          0.91 * fade(t),
          phase - 0.37,
          0.98,
          axisX,
          axisZ,
          9,
        )
      }
      if (move === 'Uppercut' || move === 'Meteor') {
        const v = move === 'Uppercut' ? out : 1 - out
        for (let i = -1; i <= 1; i += 2) {
          for (let j = 0; j < 17; j++) {
            const u = j / 16,
              angle = u * 3.09 + t * 2
            const reach = move === 'Meteor' ? (1 - u) * (0.71 + 0.19 * v) : u + v * 0.52
            const waist = 0.17 + 0.16 * Math.sin(Math.PI * u)
            this.path[j].set(
              pos.x + i * waist * Math.cos(angle),
              h.floor + 0.06 + reach * Math.max(1.22, pos.y),
              pos.z + i * waist * Math.sin(angle),
            )
          }
          this.ribbon(this.path, 17, 0.052, style.edge, 0.68 * fade(t))
        }
      }
    }
    if (finish) {
      // Broken gold arcs pull away from the final contact and leave the
      // falling rival visible at the centre of the last beat.
      const wave = fade(clamp(t * 1.41))
      for (let i = 0; i < 4; i++) {
        const angle = h.angle + i * Math.PI * 0.5 + out * 0.81
        this.ring(this.ink, q, 0.42 + 1.12 * out, 0.039, sun, wave, angle, 1.13, this.right, this.up, 9)
        this.ring(
          this.light,
          q,
          0.37 + 1.18 * out,
          0.029,
          lemon,
          wave,
          angle + 0.27,
          0.94,
          this.right,
          this.up,
          8,
        )
      }
    }
    if (flash <= 0 || nova) return
    // A contact silhouette first, then a warm core. No screen-space overlays.
    const size = radius * (0.75 + 0.42 * out)
    const spin = finish ? -0.41 : h.angle
    this.stamp(this.ink, q, size * 1.15, size * 0.87, spin, ink, flash * 0.8, GLINT)
    this.stamp(this.light, q, size * 1.32, size * 1.32, spin, style.color, flash * 0.57, GLOW)
    this.stamp(this.ink, q, size, size * 0.75, spin, style.edge, flash, GLINT)
    this.stamp(this.light, q, size * 1.14, size * 0.76, spin, white, 0.78 * flash, GLINT)
    if (finish || (parry && power > 0.5) || move === 'Counter') {
      this.stamp(this.light, q, size * 1.35, size * 0.47, spin + 0.72, white, 0.84 * flash, GLINT)
      const n = finish ? 10 : 6
      for (let i = 0; i < n; i++) {
        const u = (i * tau) / n + spin,
          s = i % 2 ? 1.48 : 1.04
        this.point
          .copy(q)
          .addScaledVector(this.right, Math.cos(u) * size * 0.31)
          .addScaledVector(this.up, Math.sin(u) * size * 0.31)
        this.end
          .copy(q)
          .addScaledVector(this.right, Math.cos(u) * size * s)
          .addScaledVector(this.up, Math.sin(u) * size * s)
        this.stroke(this.ink, this.point, this.end, size * 0.048, style.color, 0.74 * flash)
        this.stroke(this.light, this.point, this.end, size * 0.019, white, flash)
      }
    }
  }

  trace(p, root, style, strike, phase) {
    const names = strikeBones(strike.move)
    const contact = strike.contact ?? 0.35
    const peak = clamp(phase / Math.max(0.01, contact))
    const decay = fade(clamp((phase - contact) / 0.33))
    if (phase > contact + 0.33 || !names.length) return
    const yaw = p.yaw || 0
    const left = Math.cos(yaw),
      front = Math.sin(yaw)
    const footprint = strike.move === 'SkyKick' || strike.move === 'Roundhouse'
    let cache = root && this.joints.get(root)
    if (root && !cache) {
      cache = { momo: !!root.getObjectByName('Gimbal') }
      this.joints.set(root, cache)
    }
    for (let i = 0; i < names.length; i++) {
      const name = names[i],
        side = name.startsWith('Left') ? -1 : 1
      const history = this.trails[i]
      const point = this.point
      if (cache && cache[name] === undefined) {
        cache[name] =
          root.getObjectByName(cache.momo ? (footprint ? 'Boot ' : 'Elbow ') + -side : name) || null
      }
      if (cache?.[name]) {
        const joint = cache[name]
        joint.getWorldPosition(point)
        if (cache.momo) {
          point.set(0, footprint ? -0.09 : -0.077, 0)
          joint.localToWorld(point)
        }
      } else {
        const u = Math.sin((peak * Math.PI) / 2)
        const sideOffset = side * (0.27 + Math.abs(style.curve) * 0.35 * (1 - u))
        const reach = 0.23 + (footprint ? 1.12 : 0.72) * u
        point.set(
          p.x + left * sideOffset + front * reach,
          (p.y || 0) + (footprint ? 0.19 + 0.94 * u : 1.18 + style.rise * (1 - u)),
          p.z + front * sideOffset - left * reach,
        )
      }
      const window = 0.085 + style.weight * 0.05
      // Keep all samples in the preallocated queue.
      if (history.n && point.distanceToSquared(history.points[history.n - 1]) > 8) history.n = 0
      if (history.n === history.points.length || (history.n && this.clock - history.times[0] > window)) {
        let drop = 1
        while (drop < history.n && this.clock - history.times[drop] > window) drop++
        for (let j = drop; j < history.n; j++) history.points[j - drop].copy(history.points[j])
        history.times.copyWithin(0, drop, history.n)
        history.n -= drop
      }
      if (!history.n || point.distanceToSquared(history.points[history.n - 1]) > 0.00065) {
        history.times[history.n] = this.clock
        history.points[history.n++].copy(point)
      }
      const charge = clamp((phase - 0.04) * 6) * decay
      const radius = (0.135 + 0.071 * peak) * style.weight
      this.stamp(this.light, point, radius, radius, 0, style.edge, 0.71 * charge, GLOW, 0.025)
      if (history.n < 3 && charge > 0.12 && peak > 0.25) {
        // If there are too few frame samples to resolve the knuckle track,
        // bridge the wind-up pose to the observed end joint analytically.
        const x = p.x + left * side * 0.26,
          z = p.z + front * side * 0.26
        for (let j = 0; j <= 7; j++) {
          const u = j / 7
          const a = this.path[j]
            .set(x, (p.y || 0) + (footprint ? 0.34 : cache?.momo ? 0.32 : 1.21), z)
            .lerp(point, u)
          const w = Math.sin(Math.PI * u) * style.curve * 0.31
          a.x += left * w
          a.z += front * w
        }
        this.ribbon(this.path, 8, 0.093 * style.weight, style.color, 0.87 * charge)
      } else if (history.n >= 3) {
        this.ribbon(history.points, history.n, 0.123 * style.weight, style.color, 0.94 * charge)
        this.ribbon(history.points, history.n, 0.027 * style.weight, style.edge, 0.93 * charge, 2.78)
      }
    }
  }

  dodge(p) {
    if (!this.rolling) this.rollFrom.copy(this.step)
    this.rolling = p.dodge
    const distance = Math.hypot(p.x - this.rollFrom.x, p.z - this.rollFrom.z)
    if (distance < 0.05) return
    const length = Math.min(1, 1.65 / distance)
    const dx = (p.x - this.rollFrom.x) * length
    const dz = (p.z - this.rollFrom.z) * length
    const perfect = p.answer > 0
    for (let i = -1; i <= 1; i++) {
      const alpha = clamp(distance * 1.8) * clamp(p.dodge * 9)
      for (let j = 0; j <= 10; j++) {
        const u = j / 10
        const t = (1 - u) * (i ? 0.78 : 0.94)
        const bend = Math.sin(Math.PI * u) * (i * 0.055 - 0.087)
        this.path[j].set(
          p.x - dx * t + dz * i * 0.07,
          (p.y || 0) + 0.81 + 0.26 * i + bend,
          p.z - dz * t - dx * i * 0.07,
        )
      }
      this.ribbon(
        this.path,
        11,
        i ? 0.034 : 0.063,
        i ? ice : perfect ? mint : blue,
        alpha * (perfect ? 0.79 : 0.42),
      )
    }
  }

  frame(s, camera, dt, still, root) {
    dt = Math.max(0, Math.min(0.12, dt || 0))
    this.arena = !!s.arena
    this.clock += dt
    this.ink.count = this.light.count = 0
    this.right.setFromMatrixColumn(camera.matrixWorld, 0)
    this.up.setFromMatrixColumn(camera.matrixWorld, 1)
    this.eye.setFromMatrixColumn(camera.matrixWorld, 2)
    const p = s.p,
      strike = p.strike
    const reduced = still || this.reduced?.matches
    if (s.roamMode === 'walk' && !this.player && !this.hits.some((h) => h.active)) {
      this.ink.mesh.visible = this.light.mesh.visible = false
      return
    }
    if (this.player !== p) {
      this.player = p
      this.step.set(p.x, p.y || 0, p.z)
      this.distance = 0
      this.air = false
    }
    if (!strike || this.strike?.move !== strike.move || strike.t < this.elapsed || reduced) {
      this.strike = strike
      this.trails[0].n = this.trails[1].n = 0
    }
    if (strike && !reduced && s.roamMode !== 'walk' && Object.hasOwn(styles, strike.move)) {
      if (strike.move === 'Nova' && strike.resolved && !strike.landed && !this.wave?.active) {
        this.event({ type: 'impact', move: 'Nova', x: p.x, y: 1.1, z: p.z, power: 1 })
      }
      this.elapsed = strike.t
      const phase = clamp(strike.t / Math.max(0.01, strike.duration))
      this.trace(p, root, styles[strike.move], strike, phase)
    }
    if (p.dodge > 0 && !reduced && s.roamMode !== 'walk') this.dodge(p)
    else this.rolling = 0
    if (p.block && s.roamMode !== 'walk') {
      const q = this.point.set(p.x, (p.y || 0) + 0.92, p.z)
      const w = reduced ? 0.58 : 0.58 + 0.019 * Math.sin(this.clock * 4)
      for (let i = 0; i < 2; i++)
        this.ring(this.ink, q, w, 0.03, ice, 0.72, i * Math.PI - 0.89, 1.78, this.right, this.up, 11)
    }
    const travel = Math.hypot(p.x - this.step.x, p.z - this.step.z)
    if (!reduced && s.roamMode !== 'walk' && dt > 0 && (p.y || 0) < 0.095) {
      this.distance += Math.min(travel, 0.65)
      if (this.air || this.distance > 1.03 || (p.dodge > 0 && this.distance > 0.28)) {
        this.dust(p, this.air ? 1.48 : p.dodge > 0 ? 0.94 : 0.58, this.air ? 7 : 3)
        this.distance = 0
      }
    }
    this.step.set(p.x, p.y || 0, p.z)
    this.air = (p.y || 0) >= 0.095
    for (const h of this.hits) {
      if (!h.active) continue
      if (h.first) {
        if (this.arena) h.floor = 0.024
        h.first = false
        this.contact(h, strike)
        if (!reduced) this.burst(h)
      } else h.age += dt
      if (h.age >= h.life) h.active = false
      else this.shock(h, reduced)
    }
    if (reduced) {
      for (const p of this.motes) p.active = false
    } else this.particles(dt)
    if (s.roamMode === 'walk' && !this.ink.count && !this.light.count) this.player = null
    this.ink.upload()
    this.light.upload()
  }
}
