import { texture } from './surfaces.js'
import * as T from '../vendor/three.js'
import { altitude } from './terrain.js'
import { angle, clamp, random } from './city.js'
import { grove } from './trail-grove.js'
import { valley } from './trail-valley.js'
import { signals, glider, fitGlider } from './trail-signals.js'

const vec = (...a) => new T.Vector3(...a)
// Match terrain.pathCenter in both shaders so verge and footpath always meet.
const verge = `
  float pathDistance(vec2 p){
    float x=p.x, z=p.y;
    return abs(x-(.7*sin(z*.34)+9.*sin((z+8.)*.055)*min(1.,abs(z)/31.)))
      -.07*sin(z*4.7+x*6.5)-.06*sin(x*2.75+z*1.36);
  }
`

// Shared soft contact field. Trunks, stones, rails and piers stay grounded even
// beyond the range of the moving hero shadow camera.
function soil(small) {
  const c = document.createElement('canvas')
  const size = small ? 512 : 1024
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.translate(size / 2, size / 2)
  ctx.scale(size / 256, -size / 256)
  const shade = (x, z, radius, strength = 0.68) => {
    const g = ctx.createRadialGradient(x, z, 0, x, z, radius)
    g.addColorStop(0, 'rgba(0,0,0,' + strength + ')')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - radius, z - radius, radius * 2, radius * 2)
  }
  return { shade, map: new T.CanvasTexture(c) }
}

function terrain(small, contacts) {
  const n = small ? 160 : 256,
    r = random(453),
    p = [],
    colors = [],
    indices = []
  const moss = new T.Color('#385f3f'),
    hay = new T.Color('#afaf59'),
    bank = new T.Color('#56745c'),
    c = new T.Color()
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = ((i - n / 2) * 256) / n,
        z = ((j - n / 2) * 256) / n
      // The playable bounds end at z = -91. The back bank rolls into water.
      const y = altitude(x, z) - Math.max(0, -z - 113) * 0.7
      p.push(x, y, z)
      const tone =
        0.51 +
        0.18 * Math.sin(x * 0.192 + z * 0.12) +
        0.13 * Math.cos(x * 0.52 - z * 0.37) +
        0.12 * Math.sin(x * 0.83 + z * 0.57) +
        r() * 0.12
      c.copy(moss)
        .lerp(hay, tone)
        .lerp(bank, clamp((-y - 10) * 0.16, 0, 1))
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
      verge +
      `
      varying vec3 ground;
      uniform sampler2D landTexture, gravel, occlusion;
      uniform vec3 boots, companion;
      float footprint(vec3 pose, vec2 q, float size) {
        vec2 d=(q-pose.xz) / (size+.2*pose.y);
        return exp(-dot(d,d)) / (1.+pose.y*2.8);
      }
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 q=ground.xz;
      float grain=texture2D(gravel,q*.42).r;
      float mottling=texture2D(landTexture,q*.17).g;
      float noise=texture2D(landTexture,q*.038+vec2(.33,.17)).g;
      float track=pathDistance(q)+clamp((grain-.2)*.65,-.12,.22);
      vec3 meadow=diffuseColor.rgb*(.49+mottling*2.96+noise*.44);
      vec3 dirt=mix(vec3(.34,.18,.092),vec3(.69,.47,.256),smoothstep(.02,.36,noise));
      dirt*=(.52+min(grain*2.94,.95))*(1.-.14*smoothstep(.1,.95,track));
      float shore=1.-smoothstep(-16.34,-15.73,ground.y+mottling*.4);
      diffuseColor.rgb=mix(meadow,dirt,max(shore,1.-smoothstep(.61,1.19,track+mottling*.33)));
      float shadow=texture2D(occlusion,q/256.+.5).r;
      shadow*=1.-.8*footprint(boots,q,.37);
      shadow*=1.-.81*footprint(companion,q,.43);
      diffuseColor.rgb*=mix(vec3(.085,.13,.22),vec3(1.),shadow);
   `,
      )
    shader.uniforms.landTexture = { value: texture('lawn') }
    shader.uniforms.gravel = { value: texture('road') }
    Object.assign(shader.uniforms, contacts)
  }
  const mesh = new T.Mesh(g, mat)
  mesh.receiveShadow = true
  return mesh
}

const grassSpan = 31
function grass(small, contacts) {
  const r = random(92831),
    p = [],
    col = [],
    leaf = [],
    ids = [],
    anchors = []
  const add = (x, y, z, u, v, size, c) => {
    const k = p.length / 3,
      ray = (r() - 0.3) * 0.064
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
      const l = a < 2 ? 0.35 : a < 4 ? 0.98 : 1.84
      col.push(c.r * l, c.g * l, c.b * l)
      anchors.push(x, z)
      leaf.push(a < 2 ? 0 : a < 4 ? 0.55 : 1)
    }
  }
  const n = small ? 5700 : 13600
  // Repeat a fixed meadow tile around the camera. Roots sample the same terrain function as the collision model.
  const dark = new T.Color('#356440'),
    bright = new T.Color('#c3c558'),
    c = new T.Color()
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * grassSpan,
      z = (r() - 0.5) * grassSpan
    const h = r() ** 1.5 * 0.32 + 0.15,
      sz = 0.016 + r() * 0.019
    c.copy(dark).lerp(bright, r() ** 1.3 * 0.85)
    for (let j = 0; j < 3; j++) {
      const b = (r() + j) * 2.094
      add(
        x + r() * 0.23,
        -0.034,
        z + r() * 0.23,
        sz * Math.cos(b),
        sz * Math.sin(b),
        h * (0.72 + r() * 0.55),
        c,
      )
    }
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
  const uniforms = { wind: { value: 0 }, walker: { value: vec(0, 0, 0) }, occlusion: contacts.occlusion }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      verge +
      `
    attribute vec2 anchor; attribute float tip;
    uniform float wind;uniform vec3 walker;uniform sampler2D occlusion;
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
     const float grassSpan=${grassSpan.toFixed(1)};
     vec2 wrap=grassSpan*floor((walker.xz-root+grassSpan*.5)/grassSpan);
     transformed.xz+=wrap;
     vec2 location=root+wrap;
     vec2 q=location-walker.xz;
     float distanceToCamera=length(q);
     float path=pathDistance(location);
     float amp=smoothstep(.63,1.34,path)*(1.-smoothstep(8.,grassSpan*.49,distanceToCamera));
     float gust=sin(location.x*.47+location.y*.76+wind*2.1)+.37*sin(location.y*2.7+wind*3.1);
     float contact=1.-smoothstep(.12,.94,distanceToCamera);
     float patchSize=.93+.24*sin(location.x*1.79+sin(location.y*.91))*cos(location.y*2.4);
     float floorY=land(location);
     transformed.y=floorY-.037+amp*patchSize*(position.y+.04)*(1.-contact*.8);
     transformed.xz+=amp*tip*tip*(vec2(.065*gust,.038*gust)+.28*q*contact);
     vColor.rgb*=.24+.76*texture2D(occlusion,location/256.+.5).r;
     vColor.rgb+=vec3(.085,.046,.004)*tip*tip*(1.+gust*.44);
     if (amp<.01 || floorY< -16.1) transformed=vec3(location.x,floorY-.16,location.y);
   `,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;',
      )
      .replace(
        '#include <opaque_fragment>',
        `
    outgoingLight=mix(outgoingLight,diffuseColor.rgb,.11);
    #include <opaque_fragment>
   `,
      )
  }
  const mesh = new T.Mesh(g, m)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

// A soft rim on the backlit suit. Each stage has its own actor materials.
export function edgeLight(root) {
  if (root.userData.trailLight) return
  root.userData.trailLight = true
  root.traverse((o) => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return
    o.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 key=normalize(mat3(viewMatrix)*vec3(-.46,.64,-1.));
        float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.7);
        float facing=smoothstep(-.43,.64,dot(key,normal));
        outgoingLight*=1.23;
        outgoingLight+=vec3(.004,.007,.012);
        outgoingLight+=edge*mix(vec3(.018,.032,.052),vec3(.49,.24,.1),facing);
        #include <opaque_fragment>
      `,
      )
    }
    o.material.needsUpdate = true
  })
}

// Split rails and trees are scenery, so the player can walk through them.
// Fade only the part between the tracking camera and the player's silhouette.
// Screen-door coverage keeps the rest of the mesh opaque and depth-tested.
function keepInView(group, hero) {
  group.traverse((o) => {
    if (!o.isMesh || o.userData.underfoot) return
    const material = o.material
    if (material.userData.persistent) {
      o.material = material.clone()
      o.material.onBeforeCompile = material.onBeforeCompile
    }
    const setup = o.material.onBeforeCompile
    const key = o.material.customProgramCacheKey() + '/trail-cutaway'
    o.material.customProgramCacheKey = () => key
    o.material.onBeforeCompile = (shader, renderer) => {
      setup.call(o.material, shader, renderer)
      shader.uniforms.trailHero = hero
      shader.vertexShader =
        `
        uniform vec3 trailHero; varying vec3 playerPoint, scenePoint;
      ` +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        playerPoint=-(viewMatrix*vec4(trailHero,1.)).xyz;
        scenePoint=-mvPosition.xyz;
      `,
        )
      shader.fragmentShader =
        'varying vec3 playerPoint, scenePoint;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        if(scenePoint.z<playerPoint.z+.1) {
          vec2 gap=scenePoint.xy*playerPoint.z/max(scenePoint.z,.001)-playerPoint.xy;
          float outer=length(gap*vec2(.92,.23));
          float visibility=smoothstep(.58,1.16,outer)*smoothstep(.61,1.76,scenePoint.z);
          float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if (threshold>visibility) discard;
        }
      `,
        )
    }
  })
}

export class Highlands {
  constructor(small) {
    this.base = new T.Group()
    const { shade, map } = soil(small)
    this.time = { value: 0 }
    this.contacts = {
      occlusion: { value: map },
      boots: { value: vec(0, 0, 0) },
      companion: { value: vec(0, 0, 0) },
    }
    this.land = terrain(small, this.contacts)
    this.blades = grass(small, this.contacts)
    this.signals = signals(shade, this.time)
    this.sail = glider()
    this.hero = { value: vec(0, 0, 0) }
    const forest = grove(small, shade, this.time)
    keepInView(forest, this.hero)
    keepInView(this.signals.posts, this.hero)
    this.valley = valley(small, shade, this.time, this.hero)
    keepInView(this.valley.cabins, this.hero)
    this.base.add(this.land, this.blades.mesh, forest, this.valley.group, this.signals.group, this.sail)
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
    const shoulder = narrow ? 0.55 : 1.24
    const back = settings.high ? 6.9 : narrow ? 4.98 : 4.67
    const eye = altitude(p.x - A * back - B * shoulder, p.z - B * back + A * shoulder)
    const goal = Math.max(floor + 2.17 + p.y * 0.82 + (settings.high ? 1.82 : 0), eye + 1.04)
    s.eye =
      s.eye == null || Math.abs(s.eye - goal) > 4 ? goal : s.eye + (goal - s.eye) * (1 - Math.exp(-dt * 10))
    c.position.set(p.x - A * back - B * shoulder, s.eye, p.z - B * back + A * shoulder)
    const pitch = clamp((altitude(p.x + A * 6, p.z + B * 6) - floor) * 0.24, -0.65, 0.61)
    c.lookAt(
      p.x + A * 3.9 - B * shoulder * 0.38,
      floor + 1.02 + pitch + p.y * 0.68,
      p.z + B * 3.9 + A * shoulder * 0.38,
    )
    const fov = (narrow ? 63 : 54) + (p.flying && !settings.still ? 6 : 0)
    s.trailFov =
      s.trailFov == null || settings.still ? fov : s.trailFov + (fov - s.trailFov) * (1 - Math.exp(-dt * 7))
    c.fov = s.trailFov
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    world.sky.position.copy(c.position)
    world.sky.material.uniforms.time.value = t
    world.dust.position.set(p.x, floor, p.z)
    world.dust.material.uniforms.time.value = t
    world.footShadow.visible = false
    world.poolLight.visible = false
    this.contacts.boots.value.set(p.x, p.y, p.z)
    this.hero.value.set(p.x, floor + p.y + 0.95, p.z)
    this.contacts.companion.value.set(0, 500, 0)
    this.blades.uniforms.walker.value.set(p.x, floor, p.z)
    this.blades.uniforms.wind.value = this.time.value = t
    this.valley.update(t)
    const sun = world.sun
    // Backlight from the painted sun. Sky fill keeps shadow detail on the hero.
    sun.position.set(p.x - 18, 25 + floor, p.z - 39)
    sun.target.position.set(p.x, floor, p.z)
    sun.color.setHex(0xffdbac)
    sun.intensity = 3.88
    world.light.color.setHex(0xcddfff)
    world.light.groundColor.setHex(0xe2c5ac)
    world.light.intensity = 1.47
    world.scene.fog.color.setHex(0xa8b6cd)
    world.scene.fog.density = 0.00585
    const motion = p.flying
      ? s.hero === 3
        ? 'Flight'
        : 'Glide'
      : p.y > 0.03
        ? 'Jump'
        : p.speed > 2.3
          ? 'Run'
          : p.speed > 0.1
            ? 'Walk'
            : 'Idle'
    const human = world.human(s.hero, p, dt, motion, p.speed > 0 ? 1.64 : 1, 0, 0, 1)
    if (s.hero < 3) edgeLight(human)
    human.position.y = floor + p.y + 0.024
    this.sail.visible = !!p.flying && s.hero !== 3
    if (this.sail.visible) fitGlider(this.sail, human, p.yaw, t)
    const target = s.pin || s.target
    this.signals.update(s, target, theta, t)
    if (target) {
      const y = altitude(target.x, target.z)
      world.label(target, y + 3.54, s.k === 'C' ? 'MOMO' : target.name || 'Lookout')
      if (s.k === 'C') {
        const lift = 0.68 + 0.085 * Math.sin(t * 2.8)
        const yaw = Math.atan2(p.x - target.x, target.z - p.z)
        world.human(3, { ...target, yaw }, dt, 'Happy', 1.15, y + lift, 0, 1.36)
        this.contacts.companion.value.set(target.x, lift, target.z)
      }
    }
    if (s.roam && s.hero !== 3) {
      // Bring Momo into the portrait safe area and let him look back while idle.
      const offset = narrow ? -Math.min(1.14, c.aspect * 2.62) : 1.07
      const lead = narrow ? -0.15 : -0.29
      const x = p.x + B * offset + A * lead,
        z = p.z - A * offset + B * lead
      const yaw = p.speed > 0.14 || p.flying ? p.yaw : theta + Math.PI - (narrow ? -0.44 : 0.44)
      this.facing =
        this.facing == null || settings.still
          ? yaw
          : this.facing + angle(yaw - this.facing) * (1 - Math.exp(-dt * 5.5))
      const lift = p.y + (narrow ? 0.18 : 0.48)
      world.human(
        3,
        { x, z, yaw: this.facing },
        dt,
        p.flying ? 'Flight' : 'Bounce',
        1.5,
        altitude(x, z) + lift,
      )
      this.contacts.companion.value.set(x, lift, z)
    }
    for (let i = world.count; i < world.props.length; i++) world.props[i].visible = false
    gl.render(world.scene, c)
  }
}
