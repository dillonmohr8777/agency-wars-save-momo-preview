import * as T from '../vendor/three.js'

// Light cards for the indoor clearcoat. Keep the outdoor HDR for street driving.
function softboxes() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 0, c.height)
  for (const [u, color] of [
    [0, '#7090af'],
    [0.26, '#2c4155'],
    [0.45, '#0d1723'],
    [0.5, '#111a22'],
    [0.53, '#485361'],
    [0.7, '#1c222c'],
    [1, '#0f1821'],
  ])
    grad.addColorStop(u, color)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#d8f2ff' : '#fff0d6'
    const x = i * 256 + 20
    ctx.fillRect(x, 103, 209, 19)
    ctx.fillRect(x, 128, 209, 5)
    ctx.fillRect(x, 166, 184, i % 2 ? 18 : 29)
    ctx.fillRect(x, 201, 184, 3)
    for (let j = 0; j < 5; j++) ctx.fillRect(x + 161 + j * 10, 216, 7, 33)
    ctx.fillStyle = i % 2 ? '#769bbd' : '#f99a43'
    ctx.fillRect(x, 225, 155, 5)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.mapping = T.EquirectangularReflectionMapping
  return tex
}

// A single baked atlas per wall. Mullions, columns, benches and light fittings
// are real meshes so orbiting the turntable preserves parallax at the edges.
function wallArt(windows) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 768
  const ctx = c.getContext('2d')
  function box(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const sky = ctx.createLinearGradient(0, 390, 0, 624)
  sky.addColorStop(0, '#648496')
  sky.addColorStop(0.62, '#f6c990')
  sky.addColorStop(1, '#e98a48')
  box(0, 0, 2048, 768, '#182838')
  for (let i = 0; i < 8; i++) {
    const x = i * 256
    for (let j = 0; j < 32; j++) {
      box(x + j * 8, 0, 5, 652, '#223342')
      box(x + j * 8, 0, 1, 652, '#344858')
    }
    if (windows) {
      box(x + 8, 370, 240, 236, '#0b141e')
      box(x + 18, 382, 220, 202, sky)
      // Sawtooth roofline and lit factory windows across the rail yard.
      for (let j = 0; j < 5; j++) {
        const h = 20 + 35 * (1 + Math.cos((i * 5 + j) * 12.8))
        box(x + 18 + 44 * j, 584 - h, 44, h, '#67584d')
        for (let k = 0; k < 4; k++)
          box(x + 24 + 44 * j + k * 9, 590 - h, 5, 8, k === i % 4 ? '#d39051' : '#433f40')
      }
      for (let j = 1; j < 5; j++) box(x + 15 + j * 44, 380, 5, 206, '#16202a')
      for (let j = 1; j < 4; j++) box(x + 18, 379 + j * 51, 220, 6, '#16202a')
      box(x + 18, 382, 220, 202, '#33291f23')
    } else if (i % 3 === 1) {
      box(x + 5, 439, 246, 329, '#080f18')
      for (let j = 0; j < 30; j++) {
        box(x + 18, 455 + 10 * j, 220, 9, '#344657')
        box(x + 18, 455 + 10 * j, 220, 2, '#516270')
      }
      for (let j = 0; j < 4; j++) box(x + 24 + j * 54, 565, 47, 18, '#0a1219')
    } else {
      ctx.fillStyle = '#56697c'
      ctx.font = '62px Label, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('0' + (i + 1), x + 128, 605)
      for (let j = 0; j < 11; j++) box(x + 56 + j * 13, 619, 8, 6, '#855431')
    }
    if (windows || i % 3 !== 1) {
      box(x, 650, 256, 118, '#192b3b')
      box(x, 650, 256, 7, '#bd6631')
      box(x, 661, 256, 2, '#e7a773')
    }
    const lamp = ctx.createRadialGradient(x + 128, 438, 4, x + 128, 438, 250)
    lamp.addColorStop(0, '#b2d5eb75')
    lamp.addColorStop(1, '#1c304000')
    if (!windows) box(x, 433, 256, 302, lamp)
    const edge = ctx.createLinearGradient(x, 0, x + 256, 0)
    for (const [q, v] of [
      [0, 0.85],
      [0.17, 0.1],
      [0.86, 0.1],
      [1, 0.85],
    ])
      edge.addColorStop(q, 'rgba(2,10,18,' + v + ')')
    box(x, 0, 256, 768, edge)
  }
  const ao = ctx.createLinearGradient(0, 650, 0, 768)
  ao.addColorStop(0, '#09132100')
  ao.addColorStop(1, '#030911db')
  box(0, 650, 2048, 118, ao)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return new T.MeshBasicMaterial({ map: tex })
}

function workshop(sc) {
  const hall = new T.Group()
  hall.rotation.y = -0.18
  const materials = [wallArt(false), wallArt(true)]
  const parts = [],
    fixtures = []
  const matrix = new T.Object3D()
  const width = 24
  const shell = new T.PlaneGeometry(width, 9)
  for (let i = 0; i < 4; i++) {
    const wall = new T.Mesh(shell, materials[i % 2])
    wall.rotation.y = (i * Math.PI) / 2
    wall.translateZ(-12)
    wall.position.y = 4.5
    hall.add(wall)
    wall.updateMatrix()
    const box = (x, y, z, w, h, d, color, lit = false) => {
      matrix.position.set(x, y - 4.5, z)
      matrix.scale.set(w, h, d)
      matrix.updateMatrix()
      ;(lit ? fixtures : parts).push([matrix.matrix.clone().premultiply(wall.matrix), color])
    }
    for (let j = 0; j < 8; j++) {
      const x = -10.5 + j * 3
      box(x - 1.5, 4, 0.11, 0.14, 8, 0.27, 0x182431)
      box(x - 1.5, 4, 0.26, 0.23, 8, 0.045, 0x253747)
      box(x - 1.5, 0.55, 0.24, 0.26, 1.1, 0.26, 0xe07934)
      if (i % 2) {
        box(x, 1.97, 0.09, 2.94, 0.085, 0.21, 0x18222d)
        if (j % 2 === 0) {
          box(x, 0.5, 0.47, 2.55, 0.88, 0.79, 0x751f16)
          box(x, 0.98, 0.47, 2.65, 0.1, 0.88, 0x5d6164)
          for (let k = 0; k < 5; k++) box(x, 0.19 + 0.15 * k, 0.88, 2.45, 0.026, 0.03, 0x9c9890)
        }
      } else {
        box(x, 3.96, 0.21, 2.14, 0.16, 0.28, 0x111820)
        box(x, 3.92, 0.36, 2.02, 0.047, 0.045, 0xffecd4, true)
        if (j % 3 === 1) {
          for (const side of [-1, 1]) {
            box(x + side * 1.23, 1.83, 0.14, 0.087, 3.6, 0.23, 0x101a25)
            box(x + side * 1.23, 1.81, 0.26, 0.032, 3.5, 0.04, 0xffb168, true)
          }
        }
      }
    }
    box(0, 4.97, 0.2, 24, 0.17, 0.54, 0x182836)
    box(0, 4.86, 0.42, 24, 0.041, 0.041, 0x8aa8bb, true)
  }
  // Exposed roof trusses frame the tall portrait view.
  for (const z of [-9, -3, 3, 9]) {
    matrix.position.set(0, 7.1, z)
    matrix.scale.set(24, 0.29, 0.2)
    matrix.updateMatrix()
    parts.push([matrix.matrix.clone(), 0x243649])
    for (const x of [-6, 6]) {
      matrix.position.set(x, 6.937, z)
      matrix.scale.set(3.7, 0.035, 0.12)
      matrix.updateMatrix()
      fixtures.push([matrix.matrix.clone(), 0x98afbb])
    }
  }
  const cube = new T.BoxGeometry()
  for (const group of [parts, fixtures]) {
    const mat = group === parts ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial()
    const assembly = new T.InstancedMesh(cube, mat, group.length)
    group.forEach(([m, color], i) => {
      assembly.setMatrixAt(i, m)
      assembly.setColorAt(i, new T.Color(color))
    })
    hall.add(assembly)
  }
  sc.add(hall)
}

function turntable(sc, reflection, mirrorGain) {
  const material = new T.MeshStandardMaterial({ color: 0x666d78, roughness: 0.48, metalness: 0.25 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.polish = reflection
    shader.uniforms.mirrorGain = mirrorGain
    shader.vertexShader =
      'varying vec3 floorPoint; varying vec4 screenPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloorPoint=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nscreenPoint=gl_Position;',
    )
    shader.fragmentShader =
      'varying vec3 floorPoint; varying vec4 screenPoint; uniform sampler2D polish; uniform float mirrorGain;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p = floorPoint.xz;
      float r = length(p);
      float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec2 uv = screenPoint.xy / screenPoint.w * vec2(.5,-.5) + .5;
      float edge = smoothstep(3.47,3.49,r);
      float lines = smoothstep(.004,.011,min(abs(fract(p/2.).x-.5),abs(fract(p/2.).y-.5)));
      outgoingLight *= mix( .77, .26*mix(.63,1.,lines), edge ) * (.97+.06*grain);
      float groove = 1.-smoothstep(.045,.053,abs(r-3.48));
      outgoingLight *= 1.-.92*groove;
      vec3 glint = vec3(1.,.51,.14);
      float sector = step(.93,fract(atan(p.y,p.x)*3.81972));
      outgoingLight += glint * (1.-smoothstep(.007,.016,abs(r-3.4))) * (.22+.78*sector);
      outgoingLight += vec3(.19,.23,.28)*(1.-smoothstep(.004,.012,abs(r-3.56)));
      if(mirrorGain>.5){
      float blur = mix(.001,.012,smoothstep(1.,5.5,r));
      uv.y += blur*(grain-.5);
      vec3 mirrored = texture2D(polish,uv).rgb * .4;
      mirrored += .2*texture2D(polish,uv + vec2(.001, blur)).rgb;
      mirrored += .2*texture2D(polish,uv - vec2(.001, blur)).rgb;
      mirrored += .1*texture2D(polish,uv + vec2(.003, 2.*blur)).rgb;
      mirrored += .1*texture2D(polish,uv - vec2(.003, 2.*blur)).rgb;
      float grazing = 1.-normalize(cameraPosition-floorPoint).y;
      outgoingLight = mix(outgoingLight,mirrored, (.19+.29*grazing*grazing)*(1.-.48*edge));
      }
      #include <opaque_fragment>
      `,
      )
  }
  const floor = new T.Mesh(new T.PlaneGeometry(36, 36), material)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  sc.add(floor)
  return floor
}

export function createStudio(sc) {
  sc.background = new T.Color(0x132334)
  sc.fog = new T.Fog(0x14263c, 8, 61)
  const key = new T.DirectionalLight(0xffdfb7, 2.48)
  key.position.set(6, 8, -3)
  key.castShadow = true
  key.shadow.mapSize.setScalar(1024)
  Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 0.2, far: 21 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00018
  key.shadow.radius = 3
  const rim = new T.DirectionalLight(0xb5dcff, 1.93)
  rim.position.set(-6, 3, 6)
  sc.add(key, rim, new T.HemisphereLight(0xe5f3ff, 0x6c7382, 1.02))
  workshop(sc)
  const probe = softboxes()
  const reflection = { value: null }
  const mirrorGain = { value: 1 }
  const floor = turntable(sc, reflection, mirrorGain)
  const below = new T.PerspectiveCamera()
  let target, previousAngle, previousPaint, previousCar
  key.shadow.autoUpdate = false
  function draw(gl, camera, h, angle, model, paint, small) {
    if (model !== previousCar) key.shadow.needsUpdate = true
    mirrorGain.value = small ? 0 : 1
    if (small) {
      previousCar = model
      previousAngle = undefined
      gl.render(sc, camera)
      return
    }
    const width = gl.domElement.width
    const height = gl.domElement.height
    const scale = Math.min(0.48, 660 / Math.max(width, height))
    const w = Math.max(1, Math.round(width * scale))
    const v = Math.max(1, Math.round(height * scale))
    if (!target) {
      target = new T.WebGLRenderTarget(w, v)
      reflection.value = target.texture
    }
    if (
      model !== previousCar ||
      paint !== previousPaint ||
      angle !== previousAngle ||
      w !== target.width ||
      v !== target.height
    ) {
      target.setSize(w, v)
      below.copy(camera)
      below.position.y = -camera.position.y
      below.lookAt(0, -h, 0)
      const prev = gl.getRenderTarget()
      floor.visible = false
      try {
        gl.setRenderTarget(target)
        gl.render(sc, below)
      } finally {
        gl.setRenderTarget(prev)
        floor.visible = true
      }
      previousCar = model
      previousPaint = paint
      previousAngle = angle
    }
    gl.render(sc, camera)
  }
  return { probe, draw }
}
