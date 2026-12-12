import * as T from '../vendor/three.js'
import { random } from './city.js'
import { texture, trees } from './surfaces.js'
import { altitude } from './terrain.js'

// A single draw per shared model, with per-instance colour and orientation.
export function mass(geometry, poses, light = false) {
  const obj = new T.Object3D()
  const mat = light ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial()
  const mesh = new T.InstancedMesh(geometry, mat, poses.length)
  const color = new T.Color()
  for (const [i, [x, y, z, w, h, d, col, pitch = 0, yaw = 0, roll = 0]] of poses.entries()) {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(pitch, yaw, roll)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
    mesh.setColorAt(i, color.set(col))
  }
  mesh.castShadow = !light
  mesh.receiveShadow = !light
  return mesh
}

// Use world coordinates for stone courses. Blocks of different lengths keep
// matching joints, including the cut stone on the faces of the viaduct.
export function stonework(poses) {
  const mesh = mass(new T.BoxGeometry(), poses)
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.stone = { value: texture('masonry') }
    shader.vertexShader =
      'varying vec3 location;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlocation=(instanceMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      'uniform sampler2D stone; varying vec3 location;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 n = abs(normalize(cross(dFdx(location),dFdy(location))));
      vec2 coords = n.y>.7 ? location.xz : n.x>.7 ? location.zy : location.xy;
      vec3 brick = texture2D(stone,coords*vec2(.24,.29)).rgb;
      diffuseColor.rgb*= .57+min(1.,dot(brick,vec3(.77,1.23,.3)));
      diffuseColor.rgb*=mix(vec3(.65,.76,.78),vec3(1.),smoothstep(-16.5,-10.,location.y));
    `,
      )
  }
  return mesh
}

const viaductZ = -107
const waterLevel = -16.31
const span = 13.2

// Flat arch segments with a continuous curved underside. The masonry trim is
// proud of the faces to catch the raking light above the valley.
function viaduct(group, shade) {
  const stone = [],
    trim = [],
    lamps = [],
    rail = [],
    p = [],
    indices = []
  const blocks = ['#978378', '#a08c7b', '#807876', '#977d6a', '#968782']
  const r = random(387),
    z = viaductZ
  const tone = () => blocks[Math.floor(r() * blocks.length)]
  const num = 19
  for (let i = 0; i <= num; i++) {
    const x = (i - num / 2) * span
    const pier = i % 4 === 0 ? 3.6 : 2.72
    shade(x, z, 5.5, 0.92)
    // Piers extend below the lakebed. Three steps, a spring course and a cap.
    stone.push(
      [x, -11.9, z, pier + 0.94, 15.8, 5.7, tone()],
      [x, -2.94, z, pier + 0.35, 3.4, 5.15, tone()],
      [x, -4.44, z, pier + 1.1, 0.55, 5.9, '#beb29a'],
      [x, -1.32, z, pier + 0.82, 0.62, 5.79, '#b5ab97'],
      [x, -0.88, z, pier + 1.18, 0.23, 6.15, '#cabbac'],
    )
    if (i === num) break
    const middle = x + span / 2
    const a0 = p.length / 3,
      seg = 20,
      radius = 5.16
    for (let j = 0; j <= seg; j++) {
      const a = (Math.PI * j) / seg
      const X = middle + radius * Math.cos(a),
        Y = -1 + radius * Math.sin(a)
      p.push(X, Y, z + 2.55, X, 5.19, z + 2.55, X, Y, z - 2.55, X, 5.19, z - 2.55)
      if (j === seg) break
      const k = a0 + 4 * j
      indices.push(
        k,
        k + 1,
        k + 4,
        k + 1,
        k + 5,
        k + 4,
        k + 2,
        k + 6,
        k + 3,
        k + 3,
        k + 6,
        k + 7,
        k,
        k + 4,
        k + 2,
        k + 2,
        k + 4,
        k + 6,
      )
      const angle = (Math.PI * (j + 0.5)) / seg
      trim.push([
        middle + 5.5 * Math.cos(angle),
        -1 + 5.5 * Math.sin(angle),
        z + 2.61,
        0.81,
        0.87,
        0.34,
        j % 2 ? '#bfab8e' : '#cdbca4',
        0,
        0,
        angle,
      ])
    }
    stone.push(
      [x, 2.08, z, 2.92, 6.2, 5.1, tone()],
      [middle, 5.21, z, span, 0.48, 5.7, '#c6b99c'],
      [middle, 5.66, z, span, 0.5, 5.3, tone()],
      [middle, 6.01, z, span, 0.24, 5.65, '#cfc1ac'],
      [middle, 4.75, z + 2.84, 0.64, 1.25, 0.55, '#efd4a1'],
    )
    rail.push([middle, 6.95, z + 2.38, span, 0.13, 0.15, '#3b4d56'])
    for (let k = 0; k < 8; k++) rail.push([x + (k * span) / 8, 6.48, z + 2.38, 0.1, 0.93, 0.1, '#30474d'])
    if (i % 2 === 1) {
      rail.push(
        [x, 7.59, z + 1.99, 0.15, 3.22, 0.15, '#2a3c44'],
        [x, 9.05, z + 1.99, 0.64, 0.14, 0.67, '#263b47'],
        [x, 9.8, z + 1.99, 0.87, 0.19, 0.87, '#253b46'],
      )
      lamps.push([x, 9.43, z + 2, 0.51, 0.68, 0.54, '#ffe7a5'])
    }
  }
  stone.push([(num / 2) * span, 2.08, z, 2.92, 6.2, 5.1, tone()])
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  group.add(
    new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x968479, flatShading: true })),
    stonework(stone),
    mass(new T.BoxGeometry(), trim.concat(rail)),
    mass(new T.BoxGeometry(), lamps, true),
  )
}

// Overlapping folded ridges, rather than individual rocks, define the far bank.
// Noise at each crest is strongest on the nearer layers, fading into the sky.
function foothills(small) {
  const r = random(4538),
    p = [],
    colors = [],
    indices = []
  const cols = ['#314f50', '#435f70', '#786d7f']
  const n = small ? 125 : 241
  const tint = new T.Color()
  for (let layer = 0; layer < 3; layer++) {
    const start = p.length / 3
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 565
      const crest =
        Math.sin(x * 0.035 + layer * 3.1) * 8 +
        Math.sin(x * 0.084 + layer * 1.2) * 4 +
        Math.cos(x * 0.18) * 1.3
      const pass = Math.exp(-((x + 20 * layer) ** 2) / 1200)
      for (let j = 0; j < 7; j++) {
        const h = j / 6
        const z = -146 - 35 * layer - 41 * h + Math.cos(x * 0.058 + layer * 3) * 13 + r() * 5
        const y = -19 + h * (25 + 10 * layer + crest * 0.81 - pass * (31 - layer * 3) + r() * 2.7)
        p.push(x, y, z)
        tint.set(cols[layer]).multiplyScalar(0.52 + 0.49 * h + r() * 0.26)
        colors.push(tint.r, tint.g, tint.b)
        const k = start + i * 7 + j
        if (i && j) indices.push(k - 8, k - 1, k - 7, k - 7, k - 1, k)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
}

function reservoir(time, hero) {
  const sheet = new T.PlaneGeometry(570, 264, 80, 55)
  const v = sheet.getAttribute('position'),
    depths = []
  for (let i = 0; i < v.count; i++) {
    // Spread extra samples along the shoreline where the player can wade.
    const u = v.getY(i) / 132
    const z = -64 - 264 * (0.5 + u * 0.5) ** 2
    v.setY(i, -196 - z)
    depths.push(z < -124 || Math.abs(v.getX(i)) > 126 ? 6 : waterLevel - altitude(v.getX(i), z))
  }
  sheet.setAttribute('depthToBed', new T.Float32BufferAttribute(depths, 1))
  const water = new T.Mesh(
    sheet,
    new T.ShaderMaterial({
      uniforms: { time, hero, span: { value: span }, bridge: { value: viaductZ } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute float depthToBed;
      varying vec3 w; varying float depth;
      void main(){
        depth=depthToBed;
        w=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float time,span,bridge; uniform vec3 hero; varying vec3 w; varying float depth;
      void main(){
        vec3 ray=normalize(w-cameraPosition);
        float d=length(w-cameraPosition);
        float r=length(hero.xz-w.xz);
        float ripple=(1.-smoothstep(.02,.2,hero.y-.95-w.y))*(1.-smoothstep(.3,2.4,r));
        float t=sin(w.z*1.8+w.x*.22+time*1.26+sin(w.x*.94-w.z*.25))+.5*sin(w.x*.9+w.z*4.9+sin(time+w.z))+
          .24*sin(w.z*10.2+time*2.1+w.x*.7)+ripple*sin(r*19.-time*5.);
        float glint=pow(max(0.,dot(normalize(ray.xz),normalize(vec2(-.34,-1.)))),30.);
        float horizon=1.-smoothstep(.04,.48,-ray.y);
        vec3 col=mix(vec3(.09,.30,.35),vec3(.39,.62,.7),horizon)*(.96+.1*t);
        col+=glint*vec3(.58,.31,.11)*(.69+.65*smoothstep(.43,1.05,t));
        // Mirror the piers and arch openings analytically. No second scene render.
        float dist=(bridge-w.z)/min(ray.z,-.001);
        vec2 hit=w.xy+dist*vec2(ray.x,-ray.y)+vec2(t*.35,t*.64)*(.5+dist*.019);
        float rx=mod(hit.x+span*.5,span)-span*.5;
        float opening=-1.+sqrt(max(0.,5.16*5.16-rx*rx));
        float cover=max(smoothstep(4.95,5.28,abs(rx)),smoothstep(opening-.22,opening,hit.y));
        cover*=1.-smoothstep(6.,6.45,hit.y);
        if (dist>0. && ray.z<0. && abs(hit.x)<124.) col=mix(col,vec3(.21,.31,.36),cover*.83);
        col+=vec3(1.,.76,.48)*glint*smoothstep(1.17,1.51,t)*(1.-.8*cover);
        float pier=(-96.-w.z)/min(ray.z,-.001);
        vec2 cabin=w.xy+pier*vec2(ray.x,-ray.y)+vec2(t*.32,t*.41);
        if (pier>0. && ray.z<0. && abs(cabin.x+25.)<2.46 && cabin.y> -15.85 && cabin.y< -12.3){
          float pane=smoothstep(-14.75,-14.4,cabin.y)*(1.-smoothstep(-13.66,-13.35,cabin.y));
          col=mix(col,mix(vec3(.24,.17,.14),vec3(.91,.66,.34),pane),.62);
        }
        col+=vec3(.4,.6,.65)*ripple*smoothstep(.63,.99,sin(r*19.-time*5.))*.38;
        float alpha=mix(.45,1.,smoothstep(-.1,1.6,depth)+.07*t);
        alpha=mix(alpha,1.,smoothstep(4.,12.,d));
        gl_FragColor=vec4(mix(col,vec3(.78,.72,.75),smoothstep(99.,262.,d)),min(1.,alpha));
      }`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.set(0, waterLevel, -196)
  water.renderOrder = -1
  return water
}

// A three-car local service crosses the valley. It disappears into the
// cuttings at either end, never reversing or jumping while in view.
function train(group) {
  const cars = [],
    windows = [],
    portal = []
  for (let i = -1; i <= 1; i++) {
    const x = i * 12.4
    cars.push(
      [x, 6.58, 0, 11.96, 0.79, 2.34, '#132033'],
      [x, 7.98, 0, 12.08, 2.43, 2.74, '#cecabf'],
      [x, 9.22, 0, 11.91, 0.31, 2.29, '#eee8da'],
      [x, 8.26, 1.38, 12.08, 1.06, 0.06, '#133047'],
      [x, 7.53, 1.4, 12.08, 0.29, 0.06, '#ec6526'],
      [x, 7.19, 1.41, 12.08, 0.27, 0.05, '#105e84'],
      [x, 9.45, 0, 4, 0.21, 1.78, '#565f65'],
      [x, 7.75, 0, 12.52, 1.68, 1.85, '#222b36'],
    )
    for (let j = -4; j <= 4; j++)
      windows.push([x + 1.17 * j, 8.28, 1.43, 0.89, 0.67, 0.05, j % 3 ? '#ffd69a' : '#b0c7da'])
    for (const d of [-1, 1]) cars.push([x + d * 5.17, 7.85, 1.42, 0.59, 1.94, 0.045, '#718992'])
  }
  for (const d of [-1, 1]) {
    const x = d * 126
    portal.push(
      [x + d * 3, -5, viaductZ, 6, 33, 10, '#6e7068'],
      [x, 8, viaductZ, 1.2, 5, 4.4, '#0e1b27'],
      [x, 11.09, viaductZ, 2.2, 1.24, 8, '#a8997d'],
    )
    for (const k of [-1, 1]) portal.push([x, -3, viaductZ + k * 3, 2.1, 27, 1.59, '#786a60'])
  }
  const line = new T.Group()
  for (const data of [cars, windows]) {
    const strip = mass(new T.BoxGeometry(), data, data === windows)
    strip.castShadow = strip.receiveShadow = false
    strip.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying float track;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntrack=(modelMatrix*instanceMatrix*vec4(position,1.)).x;',
        )
      shader.fragmentShader =
        'varying float track;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(abs(track)>126.)discard;',
        )
    }
    line.add(strip)
  }
  group.add(line, stonework(portal))
  // Close the ends of the valley with grassy cuttings beyond walking range.
  const slopes = [],
    indices = [],
    colors = [],
    uv = [],
    treeLine = [],
    r = random(1479),
    color = new T.Color(),
    grass = new T.Color('#7e873d')
  for (const side of [-1, 1]) {
    const begin = slopes.length / 3
    for (let i = 0; i < 33; i++)
      for (let j = 0; j < 41; j++) {
        const x = 104 + 3 * j,
          z = -161 + 3 * i
        const hill = Math.min(1, Math.max(0, (x - 104) / 27)) * Math.min(1, (-z - 65) / 27, (z + 161) / 26)
        const h =
          -15 +
          hill * (35 + 3 * Math.cos(z * 0.32) + 2 * Math.sin(x * 0.62 - z * 0.29) + 6 * Math.sin(x * 0.081))
        slopes.push(x * side, h, z)
        uv.push((x + h * 0.46) / 9, z / 9)
        if (hill > 0.43 && j < 26 && Math.abs(z - viaductZ) > 7 && r() < 0.13)
          treeLine.push([x * side, h - 0.66, z, 5.8 + r() * 5.5, r() * Math.PI, '#95ad88'])
        color.set('#3d614c').lerp(grass, 0.5 + 0.4 * Math.cos(x * 0.8 - z * 0.54))
        colors.push(color.r, color.g, color.b)
        const k = begin + i * 41 + j
        if (i && j) indices.push(k - 42, k - 1, k - 41, k - 41, k - 1, k)
      }
  }
  const hills = new T.BufferGeometry()
  hills.setAttribute('position', new T.Float32BufferAttribute(slopes, 3))
  hills.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  hills.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  hills.setIndex(indices)
  hills.computeVertexNormals()
  const slope = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: texture('lawn') })
  slope.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor.rgb *= .46 + 2.65 * texture2D(map, vMapUv).g;',
    )
  }
  group.add(new T.Mesh(hills, slope), trees(treeLine))
  line.position.z = viaductZ
  return line
}

// Reuse the same timber kit for the boathouse outside the playable bank
// and the raised watchman's cabin above Signal House. The latter has open
// ground clearance, so the route underneath stays playable.
function outposts(shade) {
  const wood = [],
    glass = []
  for (const [x, y, z, raised] of [
    [-25, -15.81, -98, false],
    [-17, altitude(-17, 12) + 3.92, 12, true],
  ]) {
    const beam = (dx, dy, dz, w, h, d, paint, roll = 0) =>
      wood.push([x + dx, y + dy, z + dz, w, h, d, paint, 0, 0, roll])
    if (raised) shade(x, z, 6.4, 0.66)
    beam(0, 0, 0, 5.64, 0.26, 4.8, '#594137')
    beam(0, 0.62, 0, 4.34, 1.1, 3.6, '#7f3c25')
    beam(0, 2.55, 0, 4.34, 0.35, 3.6, '#b97339')
    beam(0, 2.76, 0, 5.36, 0.15, 4.6, '#283b48')
    for (const d of [-1, 1]) {
      for (const k of [-1, 1]) {
        beam(2.3 * d, -2.52, 1.8 * k, 0.25, 5.2, 0.25, '#5e4537')
        beam(2.12 * d, 1.36, 1.79 * k, 0.17, 2.72, 0.15, '#473932')
        if (raised) beam(d * 1.65, -0.8, k * 1.8, 0.125, 2.15, 0.15, '#594536', d * 0.83)
      }
      beam(d * 1.32, 3.27, 0, 2.9, 0.21, 4.78, '#30515a', -d * 0.36)
      beam(0, 1.74, 1.81 * d, 4.21, 1.27, 0.095, '#182e38')
      for (let j = -2; j <= 2; j++)
        glass.push([x + j * 0.78, y + 1.77, z + d * 1.863, 0.67, 1.06, 0.05, j === 1 ? '#c6d1bd' : '#edbe7b'])
      beam(d * 2.09, 1.74, 0, 0.16, 1.24, 3.54, '#20394a')
      for (let j = -1; j <= 1; j++)
        glass.push([x + d * 2.19, y + 1.77, z + j * 1.04, 0.05, 1.06, 0.92, '#c6c6a9'])
      for (let j = 0; j < 7; j++) {
        beam(0, 0.21 + 0.149 * j, 1.82 * d, 4.19, 0.04, 0.07, '#a86436')
        beam(0, 2.88 + 0.125 * j, 1.86 * d, 4.6 - 0.65 * j, 0.134, 0.14, '#87432b')
      }
      beam(0, 0.83, 2.24 * d, 5.51, 0.078, 0.082, '#392d29')
      for (let j = -4; j <= 4; j++)
        if (d < 0 || j < 1 || j > 2) beam(j * 0.68, 0.45, 2.24 * d, 0.052, 0.83, 0.052, '#392d29')
    }
    beam(0, 3.76, 0, 0.29, 0.24, 4.93, '#c78042')
    beam(1.39, 3.86, -0.94, 0.46, 1.85, 0.46, '#6f4b3d')
    beam(1.39, 4.81, -0.94, 0.56, 0.18, 0.57, '#b99c79')
    beam(1, 1.23, 1.943, 1.09, 2.17, 0.12, '#465456')
    beam(1, 1.66, 2.02, 0.77, 0.91, 0.051, '#9ab8b3')
    beam(1.37, 1.13, 2.032, 0.093, 0.093, 0.076, '#dda14f')
    if (raised) {
      for (const d of [-1, 1]) beam(1 + d * 0.34, -1.8, 2.38, 0.081, 5.2, 0.072, '#634630')
      for (let i = 0; i < 14; i++) beam(1, -0.085 - i * 0.295, 2.38, 0.78, 0.064, 0.085, '#976b4c')
    } else {
      for (let i = 0; i < 10; i++) beam(1, 0.01, 2.49 + i * 0.38, 1.93, 0.18, 0.355, '#986d48')
      for (const d of [-1, 1])
        for (const dz of [3.2, 5.75]) beam(1 + d * 0.85, -0.88, dz, 0.17, 3.48, 0.17, '#5a4234')
      // A tied skiff at the end of the jetty.
      for (const d of [-1, 1]) {
        beam(2.85 + d * 0.47, -0.34, 4.29, 0.15, 0.45, 2.9, '#235e70')
        beam(2.85 + d * 0.47, -0.1, 4.29, 0.165, 0.07, 2.98, '#ba976a')
        beam(2.85, -0.32, 4.29 + d * 1.41, 1.06, 0.4, 0.09, '#305869')
      }
      for (let j = -1; j <= 1; j++) beam(2.85, -0.19, 4.29 + j * 0.83, 0.95, 0.11, 0.29, '#92603b')
      beam(2.85, -0.44, 4.29, 0.95, 0.16, 2.85, '#513e30')
    }
  }
  const group = new T.Group()
  group.add(mass(new T.BoxGeometry(), wood), mass(new T.BoxGeometry(), glass, true))
  return group
}

// Small silhouettes against the open sky. The flock follows a wide figure
// eight, with each bird banking independently and alternating glide and flap.
function swallows(group, time) {
  const g = new T.BufferGeometry(),
    points = [],
    phase = []
  const r = random(427)
  for (let i = 0; i < 10; i++) {
    const x = 10 * r(),
      y = 4 * r(),
      z = 9 * r()
    for (const side of [-1, 1]) {
      points.push(
        x - 0.21,
        y,
        z,
        x + 0.26,
        y,
        z,
        x + 0.03,
        y + 0.09,
        z + side * 0.32,
        x + 0.26,
        y,
        z,
        x - 0.23,
        y - 0.015,
        z + side * 0.72,
        x + 0.03,
        y + 0.09,
        z + side * 0.32,
      )
      for (const weight of [0, 0, 0.28, 0, 1, 0.28]) phase.push(weight, i)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('phase', new T.Float32BufferAttribute(phase, 2))
  const mat = new T.MeshBasicMaterial({ color: 0x28303c, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.flight = time
    shader.vertexShader =
      'attribute vec2 phase;uniform float flight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float osc=flight*1.43+phase.y*7.7;
      transformed.y+=.5*sin(osc*.49)+phase.x*.36*sin(flight*18.+phase.y)*smoothstep(-.2,.6,sin(osc));
      transformed.x+=.48*cos(osc*.36);
    `,
      )
  }
  const flock = new T.Mesh(g, mat)
  group.add(flock)
  return flock
}

export function valley(small, shade, time, hero) {
  const group = new T.Group()
  const cabins = outposts(shade)
  group.add(foothills(small), reservoir(time, hero), cabins)
  viaduct(group, shade)
  const line = train(group),
    flock = swallows(group, time)
  function update(t) {
    line.position.x = ((t * 10.3 + 116) % 303) - 151.5
    const a = t * 0.17 - 0.35
    flock.position.set(46 * Math.sin(a), 12 + 3 * Math.cos(a * 2), -82 + 13 * Math.sin(a * 2))
    flock.rotation.y = -Math.atan2(26 * Math.cos(2 * a), 46 * Math.cos(a))
  }
  return { group, cabins, update }
}
