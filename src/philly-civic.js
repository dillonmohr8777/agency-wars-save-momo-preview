import * as T from '../vendor/three.js'

// One enamel dial for all four sides of the tower, each facing out so neither
// the numerals nor the hands are mirrored from the opposite side of the square.
export function clockFaces(x, y, z, daylight) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.translate(256, 256)
  const brass = '#ceae71',
    ink = '#1a2d39'
  function disk(radius, fill) {
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
  }
  disk(256, ink)
  disk(244, brass)
  disk(238, '#473721')
  disk(231, '#fcf1d8')
  disk(169, '#937643')
  disk(165, '#f7ebd2')
  disk(149, '#b49d75')
  disk(146, '#f9efdc')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 39px Georgia, serif'
  c.fillStyle = ink
  const hours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  for (let i = 0; i < 60; i++) {
    c.fillRect(-2, -230, 4, i % 5 ? 9 : 15)
    if (i % 5 === 0) c.fillText(hours[i / 5], 0, -192, 80)
    c.rotate(Math.PI / 30)
  }
  for (const [angle, length, width] of [
    [-0.98, 121, 14],
    [0.88, 174, 10],
  ]) {
    c.save()
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, -length)
    c.lineTo(width, -length * 0.69)
    c.lineTo(width * 0.42, -length * 0.59)
    c.lineTo(width * 0.64, 29)
    c.lineTo(-width * 0.64, 29)
    c.lineTo(-width * 0.42, -length * 0.59)
    c.lineTo(-width, -length * 0.69)
    c.closePath()
    c.fill()
    c.restore()
  }
  disk(18, ink)
  disk(10, brass)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const dial = new T.MeshBasicMaterial({ map })
  dial.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight
    shader.vertexShader =
      'uniform float daylight;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        `
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth*=mix(.58,1.,smoothstep(.15,.48,daylight));
      #endif
    `,
      )
  }
  dial.userData.tileMap = true
  const faces = new T.InstancedMesh(new T.CircleGeometry(7.48, 64), dial, 4)
  const side = new T.Object3D()
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2
    side.position.set(x + Math.sin(yaw) * 11.89, y, z + Math.cos(yaw) * 11.89)
    side.rotation.y = yaw
    side.updateMatrix()
    faces.setMatrixAt(i, side.matrix)
  }
  return faces
}

// Market Street finishes at the east entrance. The double doors are closed:
// the surveyed footprint is solid in the driving and walking simulation.
export function eastPortal(blocks, base) {
  const yaw = 1.395,
    a = Math.sin(yaw),
    b = Math.cos(yaw)
  const place = (u, y, depth, w, h, d, tint, roll = 0) =>
    blocks.push([66.64 + u * b + depth * a, base + y, 33.76 - u * a + depth * b, w, h, d, tint, yaw, roll])
  const sand = '#e3d4b8',
    granite = '#938c82',
    light = '#f8ebd4',
    bronze = '#524535',
    ink = '#18232c',
    brass = '#c19b60'
  place(0, 8, -1.6, 27, 17, 3.2, '#baae99')
  for (let i = 0; i < 21; i++) place(0, 0.32 + i * 0.72, 0.02, 26, 0.05, 0.09, granite)
  place(0, 4, 0.09, 8.6, 8.2, 0.32, ink)
  // Sunburst fanlight, alternating voussoirs, keystone and archivolt.
  for (let i = 0; i < 29; i++) {
    const angle = ((i + 0.5) / 29 - 0.5) * Math.PI
    const wedge = (r, l, w, d, color) =>
      place(Math.sin(angle) * r, 8 + Math.cos(angle) * r, d, w, l, 0.26, color, -angle)
    wedge(2.03, 4.18, 0.49, 0.14, '#20313a')
    if (i % 2 === 0) wedge(2.09, 4.05, 0.066, 0.34, bronze)
    wedge(4.27, 0.24, 0.49, 0.36, brass)
    wedge(4.88, i === 14 ? 1.76 : 1.11, 0.55, 0.35, i % 2 ? sand : light)
    wedge(5.5, 0.22, 0.63, 0.48, granite)
  }
  for (const sign of [-1, 1]) {
    place(sign * 2.04, 4.07, 0.26, 3.91, 7.84, 0.18, bronze)
    for (const u of [1.16, 2.86])
      for (const y of [1.51, 4.05, 6.39]) {
        place(sign * u, y, 0.37, 1.48, 2.18, 0.08, '#8d7654')
        place(sign * u, y, 0.43, 1.31, 2.02, 0.06, ink)
        place(sign * u, y, 0.48, 1.14, 1.81, 0.08, '#473c31')
      }
    place(sign * 0.31, 2.31, 0.63, 0.12, 1.28, 0.16, brass)
    for (const u of [4.96, 7.05, 11.65]) {
      const x = u * sign
      place(x, 7.74, 0.28, 1.39, 15.34, 0.74, sand)
      for (const k of [-1, 0, 1]) place(x + k * 0.37, 8, 0.68, 0.13, 12.3, 0.19, light)
      for (const [y, w, h, color] of [
        [0.48, 1.99, 1.09, granite],
        [1.17, 2.11, 0.31, light],
        [1.53, 1.71, 0.31, sand],
        [14.05, 1.72, 0.34, granite],
        [14.51, 1.87, 0.61, sand],
        [14.9, 2.1, 0.22, light],
      ])
        place(x, y, 0.32, w, h, 1.34, color)
    }
    for (const y of [4.82, 11.4]) {
      place(sign * 9.36, y, 0.12, 2.78, 4.21, 0.21, sand)
      place(sign * 9.36, y, 0.28, 2.18, 3.74, 0.18, ink)
      place(sign * 9.36, y, 0.4, 0.11, 3.77, 0.11, brass)
      place(sign * 9.36, y, 0.4, 2.24, 0.11, 0.11, brass)
      place(sign * 9.36, y - 2.14, 0.27, 3.29, 0.38, 0.64, light)
    }
  }
  place(0, 15.28, 0.41, 28, 0.48, 1.44, granite)
  place(0, 16.25, 0.31, 27.4, 1.51, 1.26, sand)
  place(0, 16.25, 1, 11, 1.22, 0.23, '#3a4c4e')
  for (let i = -15; i <= 15; i++) place(i * 0.87, 17.24, 0.58, 0.45, 0.46, 0.92, light)
  place(0, 17.65, 0.28, 28.54, 0.49, 1.95, light)
  place(0, 18.01, 0.22, 28.76, 0.27, 2.07, '#557171')
  // A carved stone threshold keeps the entry above the changing pavement.
  for (let i = 0; i < 3; i++) place(0, -0.33 + i * 0.15, 0.28, 9.68 - i * 0.28, 1, 2.7 - i * 0.48, granite)
  return {
    x: 66.64 + 1.14 * a,
    y: base + 16.25,
    z: 33.76 + 1.14 * b,
    angle: yaw,
    width: 10.86,
    height: 1.12,
    name: 'C I T Y   H A L L',
    finish: 'civic',
    oneSided: true,
  }
}

// Broad stone piers, metal caps and the recessed gate share the same two
// instanced batches. Compute the grain in metres to keep cornices in scale.
export function limestone(mesh, grain, daylight) {
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight
    shader.uniforms.stoneSample = { value: grain }
    shader.vertexShader =
      'uniform float daylight; varying vec3 wall,localPt;\n' +
      shader.vertexShader
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nwall=(instanceMatrix*vec4(position,1.)).xyz; localPt=position;',
        )
        .replace(
          '#include <fog_vertex>',
          `
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth*=mix(.74,1.,smoothstep(.15,.48,daylight));
      #endif
    `,
        )
    shader.fragmentShader =
      'varying vec3 wall,localPt; uniform sampler2D stoneSample; uniform float daylight;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 uv=vec2(wall.x+wall.z,wall.y)*.196;
      float mineral=texture2D(stoneSample,uv).r;
      float stain=texture2D(stoneSample,uv*.24).g;
      float edge=min(abs(abs(localPt.y)-.5),abs(abs(localPt.x)-.5));
      float bevel=1.-smoothstep(.0,.026,edge);
      float reflectance=clamp(diffuseColor.r*.85+diffuseColor.g*.5,.0,1.);
      outgoingLight*=(.65+.86*mineral+.66*stain)*(.92+.12*bevel);
      float night=1.-smoothstep(.12,.54,daylight);
      float lamp=pow(max(0.,.48+.52*cos((wall.z*.93+wall.x*.18)*1.57)),3.);
      vec3 warmth=vec3(.89,.55,.2)*(.42+.58*lamp)*reflectance;
      outgoingLight+=warmth*(.05+night*.7);
      #include <opaque_fragment>
      `,
      )
  }
  return mesh
}

// One illustrated cloth banner and two crossing symbols, packed into a
// reusable atlas. The walk interval follows the same cycle as the lenses.
let signalArt
export function signalGraphics(faces, clock) {
  if (!signalArt) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const c = canvas.getContext('2d'),
      navy = '#112741',
      cream = '#ffefc8'
    c.fillStyle = navy
    c.fillRect(0, 0, 256, 512)
    c.fillStyle = '#e57629'
    c.beginPath()
    c.arc(128, 254, 97, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = cream
    c.font = '128px Title, sans-serif'
    c.textAlign = 'center'
    c.fillText('PHL', 128, 134, 216)
    c.fillStyle = '#276588'
    for (const [x, y, w] of [
      [0, 243, 37],
      [41, 314, 22],
      [69, 281, 35],
      [110, 212, 33],
      [144, 277, 47],
      [196, 251, 24],
      [224, 298, 32],
    ])
      c.fillRect(x, y, w, 414 - y)
    c.fillStyle = cream
    c.fillRect(121, 179, 8, 44)
    c.fillRect(113, 219, 26, 15)
    c.fillRect(0, 386, 256, 17)
    c.fillRect(45, 237, 11, 203)
    c.strokeStyle = cream
    c.lineWidth = 7
    c.beginPath()
    c.moveTo(0, 320)
    c.lineTo(50, 241)
    c.bezierCurveTo(101, 349, 170, 371, 256, 364)
    c.stroke()
    for (let i = 0; i < 3; i++) c.fillRect(0, 451 + i * 18, 256, 8)
    c.fillStyle = '#0f1720'
    c.fillRect(256, 0, 256, 512)
    c.fillStyle = '#ff692f'
    c.beginPath()
    c.arc(393, 159, 71, 0, Math.PI * 2)
    c.fill()
    c.lineWidth = 28
    c.lineCap = 'round'
    c.strokeStyle = c.fillStyle
    for (const [x, y] of [
      [338, 51],
      [374, 30],
      [410, 38],
      [446, 60],
    ]) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x, 159)
      c.stroke()
    }
    c.beginPath()
    c.moveTo(292, 108)
    c.lineTo(347, 192)
    c.stroke()
    c.fillStyle = c.strokeStyle = '#fffae9'
    c.beginPath()
    c.arc(396, 306, 28, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.moveTo(320, 384)
    c.lineTo(390, 347)
    c.lineTo(451, 386)
    c.moveTo(390, 348)
    c.lineTo(371, 408)
    c.lineTo(313, 478)
    c.moveTo(371, 407)
    c.lineTo(433, 476)
    c.stroke()
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    signalArt = new T.MeshBasicMaterial({ map })
    signalArt.userData.persistent = true
    signalArt.onBeforeCompile = (shader) => {
      shader.uniforms.signalClock = clock
      shader.vertexShader =
        'attribute float phase; uniform float signalClock;\n' +
        shader.vertexShader
          .replace(
            '#include <uv_vertex>',
            `
          #include <uv_vertex>
          if(phase>=0. && mod(signalClock+phase,26.)<10.) vMapUv.y-=.5;
        `,
          )
          .replace(
            '#include <project_vertex>',
            `
          #include <project_vertex>
          if(length(mvPosition.xyz)>192.) gl_Position.z=gl_Position.w*2.;
        `,
          )
    }
  }
  const coords = [],
    uv = [],
    phase = [],
    index = []
  for (const { x, y, z, angle, offset } of faces) {
    const banner = offset === -1
    const w = banner ? 0.94 : 0.408,
      h = banner ? 1.96 : 0.465
    const a = Math.sin(angle),
      b = Math.cos(angle)
    for (const s of banner ? [1, -1] : [1]) {
      const i = coords.length / 3
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        coords.push(x + s * b * (u - 0.5) * w, y + h * (v - 0.5), z - s * a * (u - 0.5) * w)
        uv.push((banner ? 0 : 0.5) + 0.005 + 0.49 * u, banner ? 0.005 + 0.99 * v : 0.505 + 0.49 * v)
        phase.push(offset)
      }
      index.push(i, i + 1, i + 2, i, i + 2, i + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('phase', new T.Float32BufferAttribute(phase, 1))
  g.setIndex(index)
  return new T.Mesh(g, signalArt)
}
