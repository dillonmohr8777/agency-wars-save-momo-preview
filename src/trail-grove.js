import * as T from '../vendor/three.js'
import { texture, trees } from './surfaces.js'
import { altitude, pathCenter, lookouts } from './terrain.js'
import { clamp, random } from './city.js'
import { mass, stonework } from './trail-valley.js'

const tau = 2 * Math.PI
const up = new T.Vector3(0, 1, 0)

// A spray of leaves with internal contrast and gaps between the twigs. The
// same cutout drives the visible canopy and its dappled shadow.
function spray() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d'),
    r = random(3765)
  ctx.translate(128, 128)
  for (let j = 0; j < 15; j++) {
    const angle = j * 2.399,
      dx = Math.cos(angle),
      dy = Math.sin(angle)
    const length = (0.56 + r() * 0.43) * 112
    ctx.strokeStyle = '#71685a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(dx * length, dy * length)
    ctx.stroke()
    for (let k = 0; k < 27; k++) {
      const u = (k * 0.028 + 0.24) * length
      const offset = (r() - 0.5) * 37
      const x = dx * u - dy * offset,
        y = dy * u + dx * offset
      const l = Math.floor(96 + r() * 90 + u * 0.56)
      ctx.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
      ctx.beginPath()
      ctx.ellipse(x, y, 6 + r() * 9, 3 + r() * 4, angle + Math.sign(offset) * 0.7, 0, tau)
      ctx.fill()
    }
  }
  return new T.CanvasTexture(canvas)
}

function canopyMesh(leaves, time) {
  const mesh = mass(new T.PlaneGeometry(), leaves, true)
  const mat = mesh.material
  mat.map = spray()
  mat.side = T.DoubleSide
  mat.alphaTest = 0.39
  mat.alphaToCoverage = true
  mesh.castShadow = true
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wind = time
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(.58,.78))+wind*2.1;
      transformed.x+=.032*sin(phase+position.y*1.5);
      transformed.y+=.018*sin(phase*1.25+position.x*2.);
      vColor.rgb*=.88+.18*position.y+.11*sin(phase*.46);
    `,
      )
  }
  return mesh
}

function timber(parts, square = false) {
  const g = square ? new T.BoxGeometry() : new T.CylinderGeometry(0.67, 1, 1, 8)
  const mesh = mass(g, parts)
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.wood = { value: texture('road') }
    shader.vertexShader =
      'varying vec2 grainUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      grainUV=(position.xy+position.zy*vec2(.77,0.))*vec2(1.4,.47)+instanceMatrix[3].xz*.083;
    `,
      )
    shader.fragmentShader =
      'uniform sampler2D wood; varying vec2 grainUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float f=texture2D(wood,grainUV*vec2(2.9,.7)).r;
      float stripe=sin(grainUV.x*62.+1.9*sin(grainUV.y*7.3)+f*4.5);
      float ridges=texture2D(wood,grainUV*vec2(2.1,.35)).g;
      diffuseColor.rgb*=.44+min(f*2.3,1.12)+.05*stripe+min(.54,ridges*1.7);
    `,
      )
  }
  return mesh
}

function rocky(rocks) {
  const g = new T.SphereGeometry(1, 7, 4),
    v = g.getAttribute('position')
  for (let j = 0; j < v.count; j++) {
    const x = v.getX(j),
      y = v.getY(j),
      z = v.getZ(j)
    const f = 1 + 0.12 * Math.sin(x * 7 + y * 2 + z * 4) + 0.08 * Math.cos(x * 5 - z * 6)
    v.setXYZ(j, x * f + y * 0.24, (y * f + 0.13 * z) * 0.86, z * f)
  }
  g.computeVertexNormals()
  const mesh = mass(g, rocks)
  mesh.material.flatShading = true
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.grit = { value: texture('road') }
    shader.vertexShader =
      'varying vec3 rock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrock=(instanceMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      'uniform sampler2D grit; varying vec3 rock;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 n=abs(normalize(cross(dFdx(rock),dFdy(rock))));
      float a=texture2D(grit,rock.xz*.54+rock.y*.19).r;
      float b=texture2D(grit,rock.xy*.41+rock.z*.28).r;
      float veins=sin(18.*rock.y+rock.x*3.2+a*5.);
      diffuseColor.rgb*=.56+min(1.15,mix(b,a,n.y)*2.64)+.068*veins;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.19,.058),.36*smoothstep(.16,.31,a+n.y*.12));
    `,
      )
  }
  return mesh
}

// Split rails follow the actual terrain, leaving gaps either side of the trail.
function fence(shade) {
  const rails = []
  for (const [x, z, endX, endZ, n] of [
    [-2.04, 1.9, -3.7, -7.8, 4],
    [3.64, -1.5, 2.18, -8.75, 3],
    [-9.4, -16, -4.36, -20, 3],
    [6.34, -17, 13.53, -16, 3],
    [-27, -30, -33, -31, 3],
    [33, 27, 42, 29, 4],
    [58, -34, 67, -37, 4],
  ]) {
    const dx = (endX - x) / n,
      dz = (endZ - z) / n,
      span = Math.hypot(dx, dz),
      yaw = Math.atan2(dx, dz)
    for (let i = 0; i <= n; i++) {
      const X = x + i * dx,
        Z = z + i * dz,
        y = altitude(X, Z)
      shade(X, Z, 0.66, 0.64)
      rails.push(
        [X, y + 0.39, Z, 0.16, 1.26, 0.17, '#704a31', 0, yaw, 0.048 * Math.cos(i * 9)],
        [X, y + 0.99, Z, 0.179, 0.068, 0.177, '#c1a47a', 0, yaw],
      )
      if (!i) continue
      const h = altitude(X - dx, Z - dz)
      const e = new T.Euler(-Math.atan2(y - h, span), yaw, 0, 'YXZ').reorder('XYZ')
      for (const level of [0.38, 0.78])
        rails.push([
          X - dx * 0.5,
          (y + h) * 0.5 + level,
          Z - dz * 0.5,
          0.108,
          0.137,
          Math.hypot(y - h, span) + 0.06,
          '#976642',
          e.x,
          e.y,
          e.z,
        ])
    }
  }
  return timber(rails, true)
}

function fieldFlowers(small, group) {
  const r = random(80168),
    stems = [],
    blooms = [],
    litter = []
  const shades = ['#fce9ca', '#e9b539', '#fffbd3', '#f1a43b', '#b1bbff']
  const patches = small ? 172 : 408
  for (let i = 0; i < patches; i++) {
    const near = i < 36,
      z = near ? 2 - r() * 29 : (r() - 0.5) * 147
    const x = near ? pathCenter(z) + (i % 2 ? -1 : 1) * (1.3 + r() * 2.2) : (r() - 0.5) * 160
    if (Math.abs(x - pathCenter(z)) < 1.05) continue
    const tone = shades[Math.floor(r() * shades.length)]
    for (let j = 0; j < (near ? 11 : 6); j++) {
      const X = x + (r() - 0.5) * 1.54,
        Z = z + (r() - 0.5) * 1.54,
        y = altitude(X, Z)
      if (Math.abs(X - pathCenter(Z)) < 0.83 || y < -16.08) continue
      const h = 0.19 + r() * 0.27,
        w = 0.03 + r() * 0.031
      stems.push([X, y + h * 0.44, Z, 0.007, h * 1.16, 0.007, '#436333'])
      blooms.push([X, y + h, Z, w, w * 0.61, w, tone, r() * 0.89, r() * tau, r() - 0.5])
    }
  }
  const stem = mass(new T.CylinderGeometry(1, 1, 1, 3, 1, true), stems)
  stem.castShadow = false
  const petals = new T.BufferGeometry()
  const vertices = [0, 0, 0],
    colors = [0.82, 0.36, 0.04],
    indices = []
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20,
      k = i % 4 === 0 ? 0.36 : i % 4 === 2 ? 1 : 0.9
    vertices.push(Math.cos(a) * k, 0.36 * k, Math.sin(a) * k)
    colors.push(1, 1, 0.95)
    indices.push(0, 1 + i, 1 + ((i + 1) % 20))
  }
  petals.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  petals.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  petals.setIndex(indices)
  const buds = mass(petals, blooms, true)
  buds.material.side = T.DoubleSide
  buds.material.vertexColors = true
  // Windblown, fallen leaves along the first bend.
  for (let i = 0; i < 290; i++) {
    const z = 3 - r() * 32,
      x = pathCenter(z) + (r() > 0.5 ? 1 : -1) * (0.3 + r() * 0.95),
      y = altitude(x, z)
    const l = 0.017 + r() * 0.054
    litter.push([
      x,
      y + 0.018,
      z,
      l,
      l * 0.31,
      l * 0.64,
      ['#ae5524', '#c99235', '#734830', '#e6ac4d'][i % 4],
      0.35 * r(),
      tau * r(),
      0.41 * r(),
    ])
  }
  const leaves = mass(new T.SphereGeometry(1, 4, 2), litter)
  leaves.castShadow = false
  for (const piece of [leaves, stem, buds]) piece.userData.underfoot = true
  group.add(stem, buds, leaves)
}

export function grove(small, shade, time) {
  const group = new T.Group(),
    r = random(782),
    rocks = [],
    bark = [],
    leaves = [],
    scenery = []
  const stone = ['#806f61', '#857c69', '#798076', '#7e7167', '#8a836e', '#545d61']
  function pick(a) {
    return a[Math.floor(r() * a.length)]
  }
  function branch(x, y, z, X, Y, Z, radius) {
    const v = new T.Vector3(X - x, Y - y, Z - z),
      length = v.length()
    const dir = new T.Quaternion().setFromUnitVectors(up, v.normalize())
    const e = new T.Euler().setFromQuaternion(dir)
    bark.push([
      (x + X) * 0.5,
      (y + Y) * 0.5,
      (z + Z) * 0.5,
      radius,
      length,
      radius,
      pick(['#684536', '#614638', '#533d36']),
      e.x,
      e.y,
      e.z,
    ])
  }
  function tree(x, z, size, autumn = false, hero = false) {
    const y = altitude(x, z) - 0.21,
      lean = size * (r() - 0.5)
    const colors = autumn
      ? ['#652d26', '#9b4023', '#c7581c', '#e8841f', '#ffa52d', '#ffce5f']
      : ['#12362e', '#174a38', '#345f33', '#607e36', '#9ea83d', '#ceca5e']
    shade(x, z, size * 4.5, 0.57)
    shade(x, z, size * 1.72, 0.86)
    branch(x, y, z, x + lean, y + 3.45 * size, z + 0.2 * size, 0.35 * size)
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4,
        X = x + Math.sin(a) * 0.84 * size,
        Z = z + Math.cos(a) * 0.84 * size
      branch(x, y + size * 0.81, z, X, altitude(X, Z) - 0.11, Z, 0.145 * size)
    }
    for (let j = 0; j < 10; j++) {
      const a = j * 2.39,
        rho = (j === 9 ? 0.1 : 1 + r() * 1.38) * size
      const u = x + lean + Math.sin(a) * rho,
        w = z + Math.cos(a) * rho,
        h = y + (4.66 + r() * 1.5) * size - rho * 0.44
      const X = x + lean * 0.73,
        Y = y + (2.44 + Math.sin(a) * 0.45) * size,
        Z = z + 0.17 * size
      const elbow = X + (u - X) * 0.57,
        level = Y + (h - Y) * 0.52
      branch(X, Y, Z, elbow, level, (Z + w) * 0.5, 0.154 * size)
      branch(elbow, level, (Z + w) * 0.5, u, h, w, 0.105 * size)
      const R = (1.02 + r() * 0.69) * size
      const count = hero ? (small ? 17 : 30) : small ? 9 : 16
      for (let k = 0; k < count; k++) {
        const ang = r() * tau,
          d = r() ** 0.46 * R,
          e = r() * 2 - 1
        const dx = Math.sin(ang) * d,
          dz = Math.cos(ang) * d
        const col = colors[clamp(Math.floor(2.58 + e * 1.7 - dx * 0.36 - dz * 0.57 + r() * 0.89), 0, 5)]
        leaves.push([
          u + dx,
          h + e * 0.64 * R,
          w + dz,
          (1.33 + r() * 0.84) * size,
          (1.43 + r() * 0.83) * size,
          1,
          col,
          (r() - 0.5) * 2.4,
          r() * Math.PI,
          ang,
        ])
      }
    }
  }
  function pine(x, z, h) {
    const y = altitude(x, z)
    shade(x, z, h * 0.39, 0.75)
    bark.push([x, y + h * 0.39, z, 0.024 * h, h * 0.85, 0.024 * h, '#594335'])
    const count = small ? 24 : 38
    for (let j = 0; j < count; j++) {
      const u = j / count,
        a = j * 2.399 + r() * 0.24,
        radius = h * (1 - u) * (0.09 + r() * 0.064)
      const length = radius * 2 + 0.13 * h
      const col = ['#173c36', '#18433b', '#255646', '#345e42', '#5d7845', '#869447'][
        Math.min(5, Math.floor(5 * u + r() * 1.1))
      ]
      leaves.push([
        x + Math.sin(a) * radius,
        y + h * (0.27 + u * 0.76),
        z + Math.cos(a) * radius,
        length * 0.73,
        length,
        1,
        col,
        0.85 + r() * 0.3,
        a + Math.PI,
        r() * 0.31 - 0.16,
      ])
    }
  }
  for (const [x, z, size, fall] of [
    [-6.3, -5.5, 1.45, 0],
    [8, -8.5, 1.51, 1],
    [5, 6, 1.31, 0],
    [-13, -18, 1.02, 1],
    [-20, -21, 1.1, 0],
    [18, -29, 1.4, 0],
    [-6, 10, 1.17, 1],
    [8, -24, 0.83, 0],
  ])
    tree(x, z, size, fall, true)
  for (let i = 0; i < (small ? 99 : 162); i++) {
    const x = (r() - 0.5) * 218,
      z = (r() - 0.5) * 203
    if (
      (Math.abs(x) < 15 && z < 17) ||
      Math.abs(x - pathCenter(z)) < 4 ||
      altitude(x, z) < -16.12 ||
      lookouts.some((q) => Math.hypot(q.x - x, q.z - z) < 4)
    )
      continue
    if (i % 3 === 0) tree(x, z, 0.76 + r() * 0.82, i % 9 === 0)
    else pine(x, z, 4.8 + r() * 7)
  }
  for (let i = 0; i < (small ? 445 : 715); i++) {
    const x = r() * 226 - 113,
      z = r() * 216 - 108
    if (
      Math.abs(pathCenter(z) - x) < 1.95 ||
      Math.hypot(x, z) < 5 ||
      lookouts.some((q) => Math.hypot(q.x - x, q.z - z) < 2.2)
    )
      continue
    const R = 0.17 + r() ** 3 * 1.47,
      h = altitude(x, z)
    rocks.push([
      x,
      h - 0.079,
      z,
      R,
      R * (0.4 + r() * 0.51),
      R * (0.56 + r()),
      pick(stone),
      0.16 * r(),
      r() * tau,
      r() * 0.31,
    ])
    shade(x, z, R * 1.57, 0.87)
  }
  // Stone portals mark the sites of the former waterworks.
  for (const [x, z, h] of [
    [-18, -18, 4.6],
    [29, -70, 6.2],
    [8, 58, 5.3],
    [-52, -76, 4.3],
    [64, -38, 5],
  ]) {
    const y = altitude(x, z)
    for (const d of [-1, 1]) {
      const X = x + d * 2.73
      shade(X, z, 2.9, 0.91)
      scenery.push(
        [X, y + (h - 3) * 0.5, z, 1.36, h + 2.16, 1.48, '#887969'],
        [X, y + h - 0.55, z, 1.78, 0.44, 1.84, '#c1b697'],
        [X, altitude(X, z) + 0.15, z, 1.73, 0.58, 1.81, '#9e8a71'],
      )
    }
    for (let i = 0; i < 17; i++) {
      const a = (Math.PI * (i + 0.5)) / 17
      scenery.push([
        x + 2.73 * Math.cos(a),
        y + h - 0.4 + 2.73 * Math.sin(a),
        z,
        i === 8 ? 1.56 : 1.25,
        0.57,
        1.53,
        i === 8 ? '#d6b67f' : pick(stone),
        0,
        0,
        a,
      ])
    }
  }
  group.add(canopyMesh(leaves, time), timber(bark), rocky(rocks), stonework(scenery), fence(shade))
  fieldFlowers(small, group)
  const wild = []
  for (let i = 0; i < (small ? 230 : 456); i++) {
    const outer = i % 2 === 0
    const z = outer ? 99 + r() * 22 : r() * 187 - 94,
      x = r() * 240 - 120
    const y = altitude(x, z)
    if (
      Math.abs(x) < 12 ||
      Math.abs(x - pathCenter(z)) < 5 ||
      y < -15.85 ||
      lookouts.some((q) => Math.hypot(x - q.x, z - q.z) < 5)
    )
      continue
    const h = outer ? 9 + r() * 12 : 4 + r() * 7
    wild.push([x, y, z, h, r() * Math.PI, pick(['#dad58d', '#afca8a', '#94b788', '#c19e69'])])
    shade(x, z, h * 0.31, 0.47)
  }
  group.add(trees(wild))
  return group
}
