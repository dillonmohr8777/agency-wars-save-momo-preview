import * as T from '../vendor/three.js'
import { combatModel } from './fighters.js'

// Combat has a separate roster. These are the three male source skeletons.
// The six styles keep separate wardrobe, materials and animation state.
const models = { 6: 'rival-lanyard-bro', 7: 'rival-circle-back', 8: 'rival-deck-consultant' }
const costumes = {
  0: {
    name: 'Brayden Hype',
    top: 1.901,
    centre: 0.055,
    size: 1,
    hair: 0x2e211f,
    cloth: 0x155bce,
    leather: 0x123f8e,
    accent: 0xff8c2f,
  },
  1: {
    name: 'Paxton',
    top: 1.794,
    centre: 0.048,
    size: 0.96,
    hair: 0x171419,
    cloth: 0x9e182f,
    leather: 0x501324,
    accent: 0xf2e6ce,
  },
  5: {
    name: 'Preston Crowne',
    top: 1.975,
    centre: 0.042,
    size: 1.07,
    hair: 0x7e8287,
    cloth: 0x272031,
    leather: 0x151222,
    accent: 0xeeb549,
  },
}

// Classify the garment in the model's bind space so the graphics travel
// with the fabric. Keep the authored UVs, surface texture and skin detail.
function wardrobe(material, style) {
  material.customProgramCacheKey = () => 'corner-kit'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cornerLook = { value: style }
    shader.vertexShader =
      'varying vec3 fitPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfitPosition=position;')
    shader.fragmentShader =
      'varying vec3 fitPosition; uniform float cornerLook;\n' +
      shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `
        #include <metalnessmap_fragment>
        vec3 p=fitPosition;
        float x=abs(p.x);
        float y=p.y;
        vec3 base=diffuseColor.rgb;
        float cloth=0.;
        vec3 fabric=base;
        if(cornerLook==0.){
          if(y>.94&&y<1.661){
            cloth=smoothstep(.575,.685,(base.r-base.g)/max(.025,base.r));
            fabric=vec3(.009,.085,.47)*clamp(.37+base.r,.4,1.2);
            float v=y-x*.34;
            if(v>1.355&&v<1.39)fabric=vec3(.86,.84,.71);
            if(v>1.315&&v<1.336)fabric=vec3(1.,.215,.018);
            if(x>.234&&y<1.409)fabric=vec3(.95,.28,.03);
            if(y<1.017)fabric=vec3(.01,.024,.066);
            if(p.z>.116&&y>1.15&&y<1.325){
              float u=abs(p.x-.22*(y-1.24));
              if(u<.074&&(u>.038||abs(y-1.24)<.017))fabric=vec3(.96,.93,.86);
            }
          }else if(y<.952&&y>.14&&x<.272){
            cloth=1.;fabric=vec3(.012,.025,.054)+base*.24;
            if(x>.215)fabric=vec3(.023,.086,.28);
          }
          if(y>1.835 || (y>1.766 && p.z<.092) || (y>1.711 && p.z<.003)){
            cloth=1.;fabric=vec3(.026,.015,.011)*(.84+base.r*.75);
          }
        }else if(cornerLook==1.){
          if(y>.875&&y<1.571){
            cloth=smoothstep(.15,.32,base.b);
            fabric=vec3(.415,.013,.033)*(.48+.56*base.g);
            if(y<1.064||x>.255&&y<1.23)fabric=vec3(.055,.006,.018);
            if(x>.214&&y>1.272&&y<1.294)fabric=vec3(.84,.775,.607);
            if(x>.209&&y>1.307&&y<1.322)fabric=vec3(.84,.775,.607);
            if(y>1.41&&x<.17)fabric*=.55;
            if(y>1.51&&x<.097&&p.z>.08)fabric*=.48;
            if(x<.015&&p.z>.083)fabric=vec3(.021,.009,.013);
            if(x<.0027&&p.z>.083)fabric=vec3(.55,.282,.099);
          }
          if(y>1.715 || (y>1.659 && p.z<.091) || (y>1.608 && p.z<.01) ||
             (y>1.637 && x>.054 && base.b>.13)){
            cloth=1.;fabric=vec3(.012,.009,.012)*(.8+base.b);
          }
          if(y>.12&&y<1.093&&x<.254&&base.r>base.b*1.18){
            cloth=1.;fabric=vec3(.022,.023,.031)*(.48+base.r);
          }
        }else{
          if(y<1.692&&y>.12){
            cloth=smoothstep(.08,.22,(base.g-base.r)/max(.019,base.g));
            fabric=mix(vec3(.013,.017,.035),vec3(.089,.028,.074),smoothstep(.96,1.16,y));
            float stitch=abs(fract((p.x+.07*p.y)*50.)-.5);
            fabric*= (.45+base.g*5.)*(1.+.32*(1.-smoothstep(.02,.08,stitch)));
            if(y>1.455&&x<.155&&p.z>.062){
              float edge=x-(1.702-y)*.39;
              if(edge<.026)fabric=vec3(.017,.011,.022);
              if(abs(edge-.024)<.005)fabric=vec3(.86,.44,.116);
              if(x<.029)fabric=vec3(.36,.017,.038);
            }
            if(x>.307&&y<1.099)fabric=mix(fabric,vec3(.83,.43,.105),step(1.078,y));
            if(p.z>.088 && x<.022 && y>1.382 && y<1.624) {
              fabric=vec3(.37,.009,.019)*(.68+.45*base.r);
              cloth=1.;
            }
            // A folded brass crown on the left lapel.
            if(p.x>.08 && p.x<.144 && p.z>.067) {
              float u=abs(p.x-.112);
              if(y>1.484 && y<1.523-.017*sin(97.*u) && y>1.474+u*.6){
                cloth=1.;
                fabric=vec3(.95,.55,.144);
              }
            }
          }
          if(y>1.919 || (y>1.846 && p.z<.097) || (y>1.781 && p.z<.002) ||
             (y>1.771 && p.z<.089 && x>.065 && base.r<.096)){
            cloth=1.;fabric=vec3(.134,.146,.153)*(.79+base.r);
          }
        }
        diffuseColor.rgb=mix(base,fabric,cloth);
        roughnessFactor=mix(roughnessFactor,cornerLook==5.?.51:.694,cloth);
        metalnessFactor=mix(metalnessFactor,.065,cloth);
      `,
      )
  }
}

// One reusable draw per attachment, indexed to its bone. Build the face
// in the same bind coordinates as the head, then convert it to local space.
const parts = new Map()
const mix = (a, b, t) => a + (b - a) * t
function sculpt(key, parent, draw, inverse, roughness = 0.65, metalness = 0.05) {
  if (!parts.has(key)) {
    const shapes = []
    function add(g, x, y, z, color, rx = 0, ry = 0, rz = 0) {
      g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
      if (inverse) g.applyMatrix4(inverse)
      const count = g.attributes.position.count
      const c = new T.Color(color),
        rgb = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const value = g.userData.tint?.[i] ?? 1
        rgb[3 * i] = c.r * value
        rgb[3 * i + 1] = c.g * value
        rgb[3 * i + 2] = c.b * value
      }
      g.deleteAttribute('uv')
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      shapes.push(g)
    }
    const oval = (x, y, z, a, b, c, color, rx = 0, ry = 0, rz = 0, n = 16) =>
      add(new T.SphereGeometry(1, n, Math.max(6, n / 2)).scale(a, b, c), x, y, z, color, rx, ry, rz)
    const pipe = (pts, r, color) =>
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 12, r, 6),
        0,
        0,
        0,
        color,
      )
    draw({ add, oval, pipe })
    parts.set(key, T.mergeGeometries(shapes))
    for (const g of shapes) g.dispose()
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness })
  const piece = new T.Mesh(parts.get(key), mat)
  piece.name = key
  piece.castShadow = piece.receiveShadow = true
  parent.add(piece)
  return piece
}
// Parametric shells follow the hairline and jaw. The colour ridges are
// baked into their vertices so the surface moves with the head in one pass.
function surface(cols, rows, point) {
  const xyz = [],
    indices = [],
    tint = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [p, v] = point(i / cols, j / rows)
      xyz.push(...p)
      tint.push(v)
      if (i < cols && j < rows) {
        const a = j * (cols + 1) + i,
          b = a + cols + 1
        indices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.tint = tint
  return g
}
function face(mesh, style, kit) {
  const { hair, size } = kit
  const index = mesh.skeleton.bones.findIndex((b) => b.name === 'Head')
  const head = mesh.skeleton.bones[index],
    inverse = mesh.skeleton.boneInverses[index]
  const pt = (x, y, z) => [x * size, kit.top + y * size, kit.centre + z * size]
  const dark = style === 5 ? 0x655d59 : hair
  sculpt(
    kit.name + ' hair',
    head,
    ({ oval, pipe, add }) => {
      const line = (coords, r, color) =>
        pipe(
          coords.map((p) => pt(...p)),
          r * size,
          color,
        )
      const { sin, cos, PI } = Math
      const cut = surface(88, 20, (u, v) => {
        const a = u * PI * 2,
          front = cos(a),
          side = sin(a)
        const ridge = sin(22 * a - 2.2 * v) + 0.42 * cos(39 * a - 1.7 * v)
        const wave = style === 1 ? sin(15 * a) * cos(26 * v) : ridge
        const rim = -0.125 + 0.061 * front + 0.009 * Math.pow(side, 6)
        const height = style === 1 ? 0.031 : style === 5 ? 0.037 : 0.028
        const r = Math.sqrt(1 - v ** (style === 1 ? 4.1 : 2.8))
        const taper = (0.09 - 0.068 * front) * Math.pow(1 - v, 5)
        const outer = r * (1 + 0.038 * sin(v * PI) - taper) + wave * 0.012 * r
        let x = 0.086 * side * outer,
          z = 0.116 * front * outer - 0.004
        const y = rim + (height - rim) * v + 0.003 * wave * r + 0.011 * sin(a - 0.4) * sin(v * PI)
        if (style === 0) {
          x += 0.02 * v * v
          z += 0.037 * v * v
        }
        if (style === 5) {
          x -= 0.036 * v * v
          z -= 0.046 * v * v
        }
        return [pt(x, y, z), 0.59 + 0.44 * v + 0.16 * wave + 0.11 * sin(a * 31)]
      })
      add(cut, 0, 0, 0, hair)
      if (style === 0) {
        const band = surface(64, 5, (u, v) => {
          const a = 2 * PI * u
          return [
            pt(0.094 * sin(a), -0.083 + 0.027 * v + 0.008 * cos(a), 0.126 * cos(a) - 0.004),
            v < 0.24 ? 1.19 : 0.94,
          ]
        })
        add(band, 0, 0, 0, kit.cloth)
        const stitches = surface(64, 1, (u, v) => {
          const a = 2 * PI * u
          return [pt(0.0948 * sin(a), -0.081 + 0.006 * v + 0.008 * cos(a), 0.127 * cos(a) - 0.004), 1]
        })
        add(stitches, 0, 0, 0, kit.accent)
      }
      const beard = surface(48, 10, (u, v) => {
        const t = 2 * u - 1,
          a = t * 1.33,
          b = Math.abs(t)
        const upper = -0.215 + 0.057 * b * b + 0.052 * b ** 8
        const lower = (style === 1 ? -0.28 : style === 5 ? -0.259 : -0.249) + 0.075 * b * b
        const chin = (1 - v) ** 4
        const x = 0.079 * sin(a) * (1 - 0.23 * chin)
        const y = mix(lower, upper, v)
        const z = (0.118 - 0.025 * chin + 0.002 * sin(41 * a)) * cos(0.935 * a) + 0.001
        return [pt(x, y, z), 0.6 + 0.29 * v + 0.16 * cos(51 * a + v * 4) + 0.1 * sin(32 * a - 6 * v)]
      })
      add(beard, 0, 0, 0, dark)
      for (const s of [-1, 1]) {
        line(
          [
            [s * 0.012, -0.108, 0.109],
            [s * 0.034, -0.099, 0.105],
            [s * 0.055, -0.103, 0.092],
          ],
          0.004,
          dark,
        )
        if (style === 0) {
          oval(...pt(s * 0.031, -0.119, 0.108), 0.0046, 0.0044, 0.003, 0x272125)
          oval(...pt(s * 0.03, -0.1175, 0.111), 0.001, 0.001, 0.0006, 0xf2e1bd)
        } else {
          line(
            [
              [s * 0.002, -0.176, 0.117],
              [s * 0.017, -0.177, 0.114],
              [s * 0.034, -0.189, 0.105],
            ],
            0.0054,
            dark,
          )
        }
        if (style === 5)
          line(
            [
              [s * 0.009, -0.121, 0.114],
              [s * 0.029, -0.118, 0.112],
              [s * 0.064, -0.121, 0.105],
              [s * 0.077, -0.118, 0.057],
            ],
            0.0021,
            kit.accent,
          )
      }
    },
    inverse,
  )
}
function gloves(mesh, kit, style) {
  for (const s of [-1, 1]) {
    const hand = mesh.skeleton.bones.find((b) => b.name === (s === 1 ? 'LeftHand' : 'RightHand'))
    sculpt(
      kit.name + ' glove ' + s,
      hand,
      ({ oval, add, pipe }) => {
        const dark = kit.leather,
          cuff = kit.accent
        const w = style === 5 ? 0.95 : 1
        oval(-s * 0.018, 0.072, 0.018, 0.062 * w, 0.074, 0.075, dark, 0, 0, s * 0.107, 20)
        oval(-s * 0.039, 0.091, 0.019, 0.046 * w, 0.04, 0.069, kit.cloth, 0.07, 0, -s * 0.14)
        oval(-s * 0.068, 0.063, -0.024, 0.032 * w, 0.048, 0.031, dark, 0.25, 0, -s * 0.26)
        for (const [y, r, h, color] of [
          [-0.008, 0.056, 0.072, dark],
          [0.016, 0.057, 0.007, cuff],
          [-0.036, 0.058, 0.009, cuff],
          [-0.012, 0.058, 0.025, style === 0 ? 0xede9d7 : kit.cloth],
        ]) {
          add(new T.CylinderGeometry(r * w, r * 0.94 * w, h, 20), 0, y, 0.003, color)
        }
        const seam = []
        for (let j = -6; j <= 6; j++) {
          const a = j * 0.22
          seam.push([-s * 0.018 + s * 0.055 * w * Math.cos(a), 0.109, 0.018 + 0.066 * Math.sin(a)])
        }
        pipe(seam, 0.0024, kit.accent)
      },
      null,
      0.46,
      0.11,
    )
  }
}
export function dressFighter(body, id, style) {
  if (combatModel(style) !== id) {
    if (id !== combatModel(0)) throw new Error('Unknown fight roster combination')
    style = 0
  }
  const mesh = body.getObjectByName(models[id] + '_LOD0')
  if (!mesh?.isSkinnedMesh) throw new Error('Combat model does not match the roster')
  mesh.userData = { ...mesh.userData, fightStyle: style }
  const kit = costumes[style]
  if (!kit) return
  // Material instances are private to the combat pool. The unmodified
  // textures and source geometry continue to serve pedestrian copies.
  wardrobe(mesh.material, style)
  face(mesh, style, kit)
  gloves(mesh, kit, style)
}
