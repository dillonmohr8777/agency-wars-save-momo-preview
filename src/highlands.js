import { texture, trees } from './surfaces.js'
import * as T from '../vendor/three.js'
import { altitude, pathCenter, lookouts } from './terrain.js'
import { clamp, random } from './city.js'
import { bloomTexture } from './harbor.js'

const vec = (...a) => new T.Vector3(...a)
const groundColor = (x, z) => {
  const g =
    0.5 +
    0.18 * Math.sin(x * 0.21 + z * 0.12) +
    0.14 * Math.cos(x * 0.64 - z * 0.57) +
    0.12 * Math.sin(x * 0.83 + z * 0.52)
  const h = altitude(x, z)
  const green = new T.Color('#418440').lerp(new T.Color('#c7d54f'), g)
  if (h < -11) green.lerp(new T.Color('#81a883'), 0.75)
  const path = Math.abs(pathCenter(z) - x)
  return green.lerp(new T.Color('#d0ae6b'), Math.max(0, 1 - path / 1.36) * 0.84)
}

function terrain(small) {
  const n = small ? 160 : 320,
    r = random(453),
    p = [],
    colors = [],
    indices = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = ((i - n / 2) * 256) / n,
        z = ((j - n / 2) * 256) / n
      const y = altitude(x, z)
      p.push(x, y, z)
      const c = groundColor(x, z).multiplyScalar(0.88 + r() * 0.15)
      colors.push(c.r, c.g, c.b)
      if (j && i) {
        const k = j * (n + 1) + i
        indices.push(k - n - 2, k - 1, k - n - 1, k - 1, k, k - n - 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 ground;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ground=position;')
    shader.fragmentShader =
      'varying vec3 ground; uniform sampler2D landTexture;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float patches=sin(ground.z*1.3+sin(ground.x*1.2))*sin(ground.x*.63-ground.z*.29);
      outgoingLight*=(.69+.11*patches+texture2D(landTexture,ground.xz*.22).rgb*1.87);
      outgoingLight+=vec3(.015,.024,.012);
      #include <opaque_fragment>
   `,
      )
    shader.uniforms.landTexture = { value: texture('lawn') }
  }
  const mesh = new T.Mesh(g, mat)
  mesh.receiveShadow = true
  return mesh
}

function grass(small) {
  const r = random(92831),
    p = [],
    col = [],
    leaf = [],
    ids = [],
    anchors = []
  const add = (x, y, z, u, v, size, c) => {
    const k = p.length / 3,
      ray = r() * 0.08
    p.push(
      x - u,
      y,
      z - v,
      x + u,
      y,
      z + v,
      x - u * 0.45 + ray,
      y + size * 0.61,
      z - v * 0.45,
      x + u * 0.45 + ray,
      y + size * 0.61,
      z + v * 0.45,
      x + ray * 2.4,
      y + size,
      z,
    )
    ids.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
    for (let a = 0; a < 5; a++) {
      const l = a < 2 ? 0.46 : a < 4 ? 1.04 : 1.69
      col.push(c.r * l, c.g * l, c.b * l)
      anchors.push(x, z)
      leaf.push(a < 2 ? 0 : a < 4 ? 0.55 : 1)
    }
  }
  const n = small ? 14500 : 36000
  // Repeat a fixed meadow tile around the camera. Roots sample the same terrain function as the collision model.
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 42,
      z = (r() - 0.5) * 42
    const h = r() * 0.3 + 0.19,
      b = r() * Math.PI,
      sz = 0.023 + r() * 0.037
    const c = new T.Color('#428237').lerp(new T.Color('#ccda49'), r() * 0.8)
    add(x, -0.034, z, sz * Math.cos(b), sz * Math.sin(b), h, c)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setAttribute('anchor', new T.Float32BufferAttribute(anchors, 2))
  g.setAttribute('tip', new T.Float32BufferAttribute(leaf, 1))
  g.setIndex(ids)
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  )
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const uniforms = { wind: { value: 0 }, walker: { value: vec(0, 0, 0) } }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `
    attribute vec2 anchor; attribute float tip;
    uniform float wind;uniform vec3 walker;
    float land(vec2 p){
     float x=p.x,z=p.y;
     float rim=1./(1.+exp((z+38.+6.*sin(x*.065))/8.8));
     return 2.1*sin(x*.068+.36)*sin(z*.046)+1.34*cos(z*.085+x*.025)
      +.45*sin(x*.238+1.9)*sin(z*.168)+.145*cos(x*.41)*sin(z*.33)
      -15.*rim+max(0.,z)*.081+max(0.,abs(x)-21.)*.052+
      4.7*exp(-dot(p+vec2(36.,13.),p+vec2(36.,13.))*.0021)+3.2*exp(-dot(p-vec2(46.,-31.),p-vec2(46.,-31.))*.0026);
    }
   ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     vec3 transformed=position;
     vec2 root=anchor;
     vec2 wrap=42.*floor((walker.xz-root+21.)/42.);
     transformed.xz+=wrap;
     vec2 q=transformed.xz-walker.xz;
     float distanceToCamera=length(q);
     float path=abs(transformed.x-(.7*sin(transformed.z*.34)+9.*sin((transformed.z+8.)*.055)*min(1.,abs(transformed.z)/31.)));
     float amp=smoothstep(.44,1.8,path)*(1.-smoothstep(14.,20.,distanceToCamera));
     float gust=sin(transformed.x*.47+transformed.z*.76+wind*2.6)+.37*sin(transformed.z*2.7+wind*4.4);
     float contact=1.-smoothstep(.15,1.17,distanceToCamera);
     transformed.y=land(transformed.xz)-.046+amp*(position.y+.04)*(1.-contact*.66);
     transformed.xz+=tip*tip*(vec2(.111*gust,.055*gust)+.32*q*contact);
   `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    outgoingLight=mix(outgoingLight,diffuseColor.rgb,.38);
    #include <opaque_fragment>
   `,
    )
  }
  const mesh = new T.Mesh(g, m)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

function mass(geometry, poses, light = false) {
  const obj = new T.Object3D()
  const mat = light
    ? new T.MeshBasicMaterial()
    : new T.MeshStandardMaterial({ roughness: 0.92, flatShading: true })
  const mesh = new T.InstancedMesh(geometry, mat, poses.length)
  for (const [i, [x, y, z, w, h, d, col, pitch = 0, yaw = 0, roll = 0]] of poses.entries()) {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(pitch, yaw, roll)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
    mesh.setColorAt(i, new T.Color(col))
  }
  mesh.castShadow = !light
  mesh.receiveShadow = !light
  return mesh
}

function leafTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const b = c.getContext('2d'),
    r = random(28)
  b.translate(64, 64)
  for (let i = 0; i < 144; i++) {
    const a = r() * Math.PI * 2,
      h = 53 * Math.sqrt(r())
    b.beginPath()
    b.fillStyle = 'rgba(255,255,255,.96)'
    b.ellipse(Math.cos(a) * h, Math.sin(a) * h * 0.85, 4 + r() * 8, 2.8 + r() * 3.8, a + 0.57, 0, Math.PI * 2)
    b.fill()
  }
  return new T.CanvasTexture(c)
}

function grove(small) {
  const group = new T.Group(),
    r = random(782),
    rocks = [],
    bark = [],
    leaves = [],
    bulbs = [],
    poles = [],
    needles = [],
    scenery = []
  const stone = ['#656e75', '#809095', '#888474', '#6c6f65', '#918870', '#5b767b']
  function pick(a) {
    return a[Math.floor(r() * a.length)]
  }
  function branch(x, y, z, X, Y, Z, radius) {
    const v = vec(X - x, Y - y, Z - z),
      length = v.length()
    const dir = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), v.normalize())
    const e = new T.Euler().setFromQuaternion(dir)
    bark.push([
      (x + X) * 0.5,
      (y + Y) * 0.5,
      (z + Z) * 0.5,
      radius,
      length,
      radius,
      pick(['#614233', '#613e32', '#482f31']),
      e.x,
      e.y,
      e.z,
    ])
  }
  function tree(x, z, scale, autumn = false) {
    const y = altitude(x, z) - 0.32,
      lean = scale * (r() - 0.5),
      size = scale
    const colors = autumn
      ? ['#87331b', '#bb4620', '#dd7122', '#fb9b2c', '#ffce43']
      : ['#10483b', '#236639', '#4d9229', '#95be2f', '#d1db52']
    branch(x, y, z, x + lean, y + 3.4 * size, z + 0.2 * size, 0.37 * size)
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4
      branch(
        x,
        y + size * 0.86,
        z,
        x + Math.sin(a) * 0.89 * size,
        y + 0.18,
        z + Math.cos(a) * 0.89 * size,
        0.15 * size,
      )
    }
    for (let j = 0; j < 9; j++) {
      const a = j * 2.39,
        rho = (j === 8 ? 0.1 : 1 + r() * 1.38) * scale
      const u = x + lean + Math.sin(a) * rho,
        w = z + Math.cos(a) * rho,
        h = y + (4.66 + r() * 1.5) * scale - rho * 0.42
      branch(x + lean * 0.72, y + 2.45 * size, z, u, h, w, 0.135 * size)
      const R = (1.12 + r() * 0.74) * scale
      for (let k = 0; k < (small ? 13 : 23); k++) {
        const ang = r() * Math.PI * 2,
          d = r() ** 0.45 * R,
          e = r() * 2 - 1
        const dx = Math.sin(ang) * d,
          dz = Math.cos(ang) * d
        const X = u + dx,
          Y = h + e * 0.69 * R,
          Z = w + dz
        const col = colors[clamp(Math.floor(2 + e * 1.85 - dx * 0.27 - dz * 0.45 + r() * 0.63), 0, 4)]
        leaves.push([
          X,
          Y,
          Z,
          (0.94 + r() * 0.86) * size,
          (1 + r() * 0.88) * size,
          1,
          col,
          (r() - 0.5) * 2.4,
          r() * Math.PI,
          ang,
        ])
      }
    }
  }
  // Frame the overlook without blocking the route into the basin.
  for (const [x, z, q, a] of [
    [-7, -5, 1.58, 0],
    [9, -9, 1.45, 1],
    [5, 6, 1.31, 0],
    [-13, -18, 0.9, 1],
    [-20, -21, 1.1, 0],
    [18, -29, 1.4, 0],
  ])
    tree(x, z, q, !!a)
  for (let i = 0; i < (small ? 85 : 156); i++) {
    const x = (r() - 0.5) * 205,
      z = (r() - 0.5) * 188
    if (
      (Math.abs(x) < 17 && z < 17) ||
      Math.abs(x - pathCenter(z)) < 4 ||
      lookouts.some((q) => Math.hypot(q.x - x, q.z - z) < 4)
    )
      continue
    if (i % 3 === 0) tree(x, z, 0.7 + r() * 0.83, i % 9 === 0)
    else {
      const h = altitude(x, z),
        height = 3.3 + r() * 8
      bark.push([x, h + height * 0.36, z, 0.23, height * 0.81, 0.23, '#583e2f'])
      for (let j = 0; j < 6; j++) {
        const w = height * (0.25 - 0.025 * j)
        needles.push([
          x,
          h + height * (0.35 + j * 0.116),
          z,
          w,
          height * 0.42,
          w,
          ['#214b42', '#1e5950', '#1c6753', '#3c8451', '#589349', '#91ad42'][j],
          0,
          r() * 4,
          0,
        ])
      }
    }
  }
  for (let i = 0; i < 860; i++) {
    const x = r() * 226 - 113,
      z = r() * 220 - 110
    if (Math.abs(pathCenter(z) - x) < 1.9 || Math.hypot(x, z) < 6) continue
    const R = 0.19 + r() ** 3 * 1.46,
      h = altitude(x, z)
    rocks.push([
      x,
      h - 0.09,
      z,
      R,
      R * (0.31 + r() * 0.38),
      R * (0.56 + r()),
      pick(stone),
      0.16 * r(),
      r() * 6,
      r() * 0.36,
    ])
  }
  for (let i = 0; i < 440; i++) {
    const x = (r() - 0.5) * 535,
      z = -120 - r() * 160,
      R = 7 + r() * 26
    if (Math.abs(x) < 46 + Math.sin(z * 0.044) * 29) continue
    const h = -30 + r() * 17 + Math.abs(x) * 0.055
    rocks.push([
      x,
      h,
      z,
      R,
      R * (0.48 + r() * 0.5),
      R,
      pick(['#3b706b', '#649481', '#336578', '#61878c']),
      r() * 0.4,
      r() * 6,
      r() * 0.55,
    ])
  }
  for (let i = 0; i < (small ? 340 : 780); i++) {
    const x = (r() - 0.5) * 115,
      z = (r() - 0.5) * 113
    if (Math.abs(pathCenter(z) - x) < 1.36) continue
    const hue = pick(['#faeee0', '#ffbe21', '#ff8b49', '#97acff', '#fffce4', '#ffd969'])
    for (let j = 0; j < (small ? 4 : 7); j++) {
      const u = x + r() * 2 - 1,
        v = z + r() * 2 - 1,
        y = altitude(u, v),
        h = 0.15 + 0.2 * r()
      bulbs.push([u, y + h, v, 0.048, 0.036, 0.04, hue, 0.17, r(), 0.26])
    }
  }
  // Stone arches, an old aqueduct and a signal tower.
  for (const [x, z, h] of [
    [-18, -18, 4.6],
    [29, -70, 6.2],
    [8, 58, 5.3],
    [-52, -76, 4.3],
    [64, -38, 5],
  ]) {
    const y = altitude(x, z)
    for (const d of [-1, 1]) {
      for (let j = 0; j < 8; j++)
        scenery.push([
          x + d * 2.73,
          y - 0.78 + ((h + 1) * j) / 8,
          z,
          1.36,
          (h + 1) / 8 - 0.018,
          1.48,
          pick(stone),
          0,
          r() * 0.08,
          0,
        ])
      scenery.push([x + d * 2.73, y + h - 0.55, z, 1.78, 0.44, 1.84, '#c1b697'])
    }
    for (let i = 0; i < 15; i++) {
      const a = (Math.PI * (i + 0.5)) / 15
      scenery.push([
        x + 2.73 * Math.cos(a),
        y + h - 0.4 + 2.73 * Math.sin(a),
        z,
        1.25,
        0.59,
        1.53,
        i === 7 ? '#f0d899' : pick(stone),
        0,
        0,
        a,
      ])
    }
  }
  for (let i = 0; i < 19; i++) {
    const x = -99 + i * 11
    scenery.push([x, -9, -107, 2.4, 31, 2.35, '#779195'])
    scenery.push([x, 6, -107, 11.1, 1.25, 3, '#81837c'])
    for (let j = 0; j < 10; j++) {
      const a = ((j + 0.5) * Math.PI) / 10
      scenery.push([
        x + 5.5 + 5.48 * Math.cos(a),
        0.4 + 5.5 * Math.sin(a),
        -107,
        1.31,
        1.92,
        2.45,
        '#819290',
        0,
        0,
        a,
      ])
    }
  }
  for (const q of lookouts) {
    const y = altitude(q.x, q.z)
    for (const d of [-1, 1]) {
      poles.push([q.x + 2.42 * d, y + 1.27, q.z, 0.12, 3.68, 0.12, '#614030'])
      poles.push([q.x + 2.42 * d, y + 3.17, q.z, 0.21, 0.24, 0.21, '#ffcb47'])
      for (let k = 0; k < 8; k++)
        poles.push([
          q.x + d * (2.49 + k * 0.16),
          y + 2.73 + 0.082 * Math.sin(k * 0.85),
          q.z + 0.11 * Math.cos(k * 0.95),
          0.175,
          0.56 - k * 0.046,
          0.025,
          '#dc5329',
        ])
    }
  }
  const leaf = mass(new T.PlaneGeometry(1.5, 1.5), leaves, true)
  leaf.material.map = leafTexture()
  leaf.material.side = T.DoubleSide
  leaf.material.alphaTest = 0.46
  const time = { value: 0 }
  leaf.material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = time
    shader.vertexShader =
      'uniform float clock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.x+=.073*sin(clock*1.96+instanceMatrix[3].z+position.y*1.3);
    transformed.y+=.044*sin(clock*2.14+instanceMatrix[3].x+position.x*1.75);
  `,
      )
  }
  group.add(
    leaf,
    mass(new T.CylinderGeometry(0.71, 1.1, 1, 8), bark),
    mass(new T.SphereGeometry(1, small ? 5 : 7, small ? 3 : 5), rocks),
    mass(new T.CylinderGeometry(0.03, 1, 1, 8), needles),
    mass(new T.BoxGeometry(), scenery),
    mass(new T.BoxGeometry(), poles),
    mass(new T.SphereGeometry(1, 5, 3), bulbs, true),
  )
  const wild = []
  for (let k = 0; k < 145; k++) {
    const x = r() * 196 - 98,
      z = r() * 158 - 89
    if (Math.abs(x) < 12 || Math.abs(x - pathCenter(z)) < 5) continue
    wild.push([x, altitude(x, z), z, 4 + r() * 7, r() * Math.PI, r() > 0.49 ? '#fff095' : '#bad784'])
  }
  group.add(trees(wild))
  return { group, time }
}

export class Highlands {
  constructor(small) {
    this.base = new T.Group()
    this.land = terrain(small)
    this.blades = grass(small)
    this.trees = grove(small)
    this.lake = new T.Mesh(
      new T.PlaneGeometry(700, 440),
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: `varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform float time;varying vec3 w;
    void main(){
      float d=length(w-cameraPosition);
      float t=sin(w.z*2.+w.x*.3+time)+.61*sin(w.x*1.27+w.z*4.9+sin(time+w.z))+.3*sin(w.z*13.+time*2.);
      float sun=smoothstep(.7,.99,dot(normalize(w.xz-cameraPosition.xz),normalize(vec2(-.35,-1.))));
      vec3 c=mix(vec3(.07,.52,.58),vec3(.32,.72,.78),.4+t*.23);
      c+=vec3(1.,.82,.47)*sun*smoothstep(.75,1.85,t);
      gl_FragColor=vec4(mix(c,vec3(.75,.847,.91),smoothstep(65.,261.,d)),1.);
    }`,
      }),
    )
    this.lake.rotation.x = -Math.PI / 2
    this.lake.position.set(0, -16.31, -198)
    this.base.add(this.land, this.blades.mesh, this.trees.group, this.lake)
    const rings = []
    for (let i = 0; i < 56; i++) {
      const a = (2 * Math.PI * i) / 56
      rings.push([
        Math.cos(a) * 1.38,
        Math.sin(a) * 1.38,
        0,
        0.048,
        i % 4 === 0 ? 0.176 : 0.118,
        0.087,
        i % 4 === 0 ? '#ffffff' : '#ffe069',
        0,
        0,
        a,
      ])
    }
    this.beacon = mass(new T.BoxGeometry(), rings, true)
    this.glow = new T.Sprite(
      new T.SpriteMaterial({
        map: bloomTexture(),
        color: 0xffb336,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0.56,
      }),
    )
    this.glow.scale.set(6, 6, 1)
    this.base.add(this.beacon, this.glow)
    const sails = [],
      ribs = []
    for (const d of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const u = j * 0.15
        sails.push([
          d * (u + 0.09),
          0.38 - u * 0.35,
          -u * 0.18,
          0.175,
          0.044,
          0.84 - u * 0.26,
          j === 0 || j === 9 ? '#f27b31' : j % 2 ? '#157c91' : '#33bfc2',
          0.15,
          0,
          -d * 0.34,
        ])
      }
      ribs.push([d * 0.46, -0.04, 0, 0.028, 1.03, 0.024, '#45302c', 0, 0, -d * 1.02])
    }
    this.sail = mass(new T.BoxGeometry(), sails.concat(ribs))
    this.base.add(this.sail)
  }
  frame(world, s, dt, settings) {
    const { p } = s,
      gl = world.gl,
      c = world.camera,
      t = settings.still ? 0 : s.t
    const floor = altitude(p.x, p.z)
    const theta = s.view,
      A = Math.sin(theta),
      B = -Math.cos(theta),
      narrow = innerWidth < innerHeight
    const shoulder = narrow ? 0.8 : 1.04
    const back = settings.high ? 6.7 : narrow ? 4.67 : 4.08
    const eye = altitude(p.x - A * back, p.z - B * back)
    const goal = Math.max(floor + 2.33 + p.y * 0.84 + (settings.high ? 1.74 : 0), eye + 1.25)
    s.eye = s.eye == null ? goal : s.eye + (goal - s.eye) * clamp(dt * 9, 0.14, 1)
    c.position.set(p.x - A * back - B * shoulder, s.eye, p.z - B * back + A * shoulder)
    const pitch = clamp((altitude(p.x + A * 6, p.z + B * 6) - floor) * 0.27, -0.67, 0.61)
    c.lookAt(
      p.x + A * 3.9 - B * shoulder * 0.38,
      floor + 1.06 + pitch + p.y * 0.58,
      p.z + B * 3.9 + A * shoulder * 0.38,
    )
    c.fov = (narrow ? 64 : 57) + (p.flying ? 8 : 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    world.sky.position.copy(c.position)
    world.sky.material.uniforms.time.value = t
    world.dust.position.set(p.x, floor, p.z)
    world.dust.material.uniforms.time.value = t
    world.footShadow.position.set(p.x, floor + 0.085, p.z)
    world.footShadow.visible = true
    world.poolLight.visible = false
    this.blades.uniforms.walker.value.set(p.x, floor, p.z)
    this.blades.uniforms.wind.value = this.trees.time.value = this.lake.material.uniforms.time.value = t
    const sun = world.sun
    sun.position.set(p.x - 16, 33 + floor, p.z - 23)
    sun.target.position.set(p.x, floor, p.z)
    const motion = p.flying
      ? 'Present'
      : p.y > 0.03
        ? 'Jump'
        : p.speed > 2.3
          ? 'Run'
          : p.speed > 0.1
            ? 'Walk'
            : 'Idle'
    const human = world.human(s.hero, p, dt, motion, p.speed > 0 ? 1.64 : 1, 0, 0, 1)
    human.position.y = floor + p.y + 0.024
    this.sail.visible = !!p.flying
    this.sail.position.set(p.x, floor + 1.84 + p.y, p.z)
    this.sail.rotation.y = -p.yaw
    const target = s.pin || s.target
    this.beacon.visible = this.glow.visible = !!target
    if (target) {
      const y = altitude(target.x, target.z)
      this.beacon.position.set(target.x, y + 1.62, target.z)
      this.beacon.rotation.set(0, -theta, t * 0.23)
      this.glow.position.copy(this.beacon.position)
      world.label(target, y + 3.55, s.k === 'C' ? 'MOMO' : target.name || 'Lookout')
      if (s.k === 'C')
        world.human(3, { ...target, yaw: Math.PI }, dt, 'Happy', 1.15, y + 0.14 + 0.094 * Math.sin(t * 3))
    }
    if (s.roam) {
      const x = p.x + B * 1.24 - A * 0.72,
        z = p.z - A * 1.24 - B * 0.72
      world.human(3, { x, z, yaw: p.yaw }, dt, 'Bounce', 1.5, altitude(x, z) + p.y + 0.27)
      for (const q of lookouts)
        if (!s.save.lookouts.includes(q.id) && target !== q) {
          const y = altitude(q.x, q.z)
          world.box(q.x, y + 3.6, q.z, 0.12, 7, 0.12, 0x66fff6, 0.65)
          world.box(q.x, y + 7.1, q.z, 0.77, 0.77, 0.77, 0xffec9e).rotation.y = t * 0.94
        }
    }
    for (let i = world.count; i < world.props.length; i++) world.props[i].visible = false

    gl.render(world.scene, c)
  }
}
