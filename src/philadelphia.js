import * as T from '../vendor/three.js'
import {
  Atlas,
  cellId,
  tileOf,
  SIZE,
  elevation,
  roadPoint,
  landing,
  solidAt,
  nearestPlace,
  countyAt,
  contained,
} from './region.js'
import { random, dist, bearing } from './city.js'

const cache = new Atlas()
const colors = new Map()
function color(s) {
  if (typeof s !== 'string') return s
  if (!colors.has(s)) colors.set(s, new T.Color(s))
  return colors.get(s)
}
class Sheet {
  pos = []
  rgb = []
  indices = []
  uv = []
  tile = []
  vertex(x, y, z, c, u = 0, v = 0, tileSlot = 0) {
    this.pos.push(x, y, z)
    c = color(c)
    this.rgb.push(c.r, c.g, c.b)
    if (tileSlot) {
      this.uv.push(u, v)
      this.tile.push(tileSlot)
    }
  }
  quad(a, b, c, d, tint) {
    const i = this.pos.length / 3
    for (const p of [a, b, c, d]) this.vertex(...p, tint)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  mesh(material) {
    if (!this.pos.length) return null
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.indices)
    if (this.tile.length) {
      g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
      g.setAttribute('tileSlot', new T.Float32BufferAttribute(this.tile, 1))
    }
    g.computeVertexNormals()
    const m = new T.Mesh(g, material)
    m.receiveShadow = true
    return m
  }
  cover(rings, level, c) {
    const q = rings.map((a) => {
      const pts = []
      for (let i = 0; i < a.length; i += 2) pts.push(new T.Vector2(a[i], a[i + 1]))
      return pts
    })
    if (!q[0]?.length) return
    const triangles =
      q.length === 1 && q[0].length === 4
        ? [
            [0, 1, 2],
            [2, 3, 0],
          ]
        : T.ShapeUtils.triangulateShape(q[0], q.slice(1))
    const points = q.flat(),
      offset = this.pos.length / 3
    for (const { x, y } of points) this.vertex(x, level(x, y), y, c)
    for (const [i, j, k] of triangles) {
      const A = points[i],
        B = points[j],
        C = points[k]
      if ((B.y - A.y) * (C.x - A.x) > (B.x - A.x) * (C.y - A.y))
        this.indices.push(i + offset, j + offset, k + offset)
      else this.indices.push(i + offset, k + offset, j + offset)
    }
  }
}
const flat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const stripe = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
function architecture(map) {
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float tileSlot; varying float faceIndex; varying vec3 facePoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n faceIndex=tileSlot; facePoint=position;',
      )
    shader.fragmentShader =
      'varying float faceIndex; varying vec3 facePoint;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    float part=faceIndex-1.;
    vec2 repeatUV=vMapUv;
    vec2 f=mix(vec2(.006),vec2(.994),fract(repeatUV));
    vec2 coord=(vec2(mod(part,4.),floor(part/4.))+f)/vec2(4.,2.);
    vec4 paint=textureGrad(map,coord,dFdx(repeatUV)*vec2(.25,.5),dFdy(repeatUV)*vec2(.25,.5));
    if(part>7.5){
      // Glass curtain walls, stone spandrels and arched windows share the city atlas draw call.
      bool landmark=part>10.5;
      vec2 cell=repeatUV*vec2(landmark?2.:3.,2.);
      vec2 a=fract(cell)-.5;
      vec2 fw=min(fwidth(cell)*.55,.26);
      vec2 grid=abs(a);
      float noise=fract(sin(dot(floor(cell),vec2(52.68,73.24)))*31453.91);
      float lit=step(.89,noise);
      float edge=abs(normalize(cameraPosition-facePoint).y);
      float sky=smoothstep(17.,152.,facePoint.y);
      float layer=floor(part+.1);
      vec3 shade=mix(vec3(.052,.106,.15),vec3(.22,.51,.67),sky);
      shade=mix(shade,vec3(.58,.72,.75),edge*.64);
      shade=mix(shade,vec3(.87,.65,.44),.23*smoothstep(.55,.83,sin(facePoint.y*.05+facePoint.z*.023+facePoint.x*.02)));
      shade*=.83+.31*noise;
      vec3 lighted=mix(shade,vec3(.97,.62,.26),lit*.75);
      vec3 border=vec3(.12,.19,.24);
      vec2 size=vec2(.465,.41);
      if(layer==9.){size=vec2(.36,.35);border=vec3(.60,.56,.48);}
      if(layer==10.){size=vec2(.438,.32);border=vec3(.1,.16,.21);lighted*=vec3(.64,1.,1.17);}
      if(landmark){
        size=vec2(.24,.318);
        grid.y=max(grid.y,length(vec2(a.x,max(0.,a.y-.108)))*1.26);
        border=mix(vec3(.75,.68,.57),vec3(.41,.40,.36),step(.416,abs(a.y))*.62);
        shade=mix(vec3(.041,.07,.09),vec3(.12,.16,.2),noise);
        lighted=mix(shade,vec3(.95,.71,.39),lit*.62);
        border*=1.-.09*step(.475,abs(a.x));
      }
      vec2 frame=1.-smoothstep(size-fw-.002,size+fw+.002,grid);
      float pane=frame.x*frame.y;
      vec3 glass=mix(border,lighted,pane);
      glass=mix(glass,border*.75,pane*(1.-smoothstep(.008,.027+fw.x,abs(a.x)))*.8);
      glass*=1.-.26*(1.-smoothstep(.34,.486,abs(a.y-.453)));
      paint=vec4(glass,1.);
    }
    diffuseColor*=paint;

  `,
      )
  }
  return m
}
function roadSkin() {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pt;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pt=position;')
    shader.fragmentShader =
      'varying vec3 pt;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 grid=pt.xz;
    float hash=fract(3532.236*sin(dot(floor(grid*28.),vec2(17.75,52.63))));
    outgoingLight*=.83+.32*hash;
    outgoingLight+=vec3(.058,.10,.14)*pow(1.-abs(normalize(cameraPosition-pt).y),4.);
    #include <opaque_fragment>
   `,
      )
  }
  return m
}
const asphalt = roadSkin()
function ribbon(sheet, terrain, x, z, X, Z, half, Y, c, shift = 0, cap = 0.035) {
  const length = Math.hypot(X - x, Z - z)
  if (length < 0.025) return
  const ux = (X - x) / length,
    uz = (Z - z) / length
  const point = (u, v) => {
    const a = x + ux * u - uz * (v + shift),
      b = z + uz * u + ux * (v + shift)
    return [a, terrain(a, b) + Y, b]
  }
  sheet.quad(point(-cap, -half), point(-cap, half), point(length + cap, half), point(length + cap, -half), c)
}
function groundSheet(tile, coarse) {
  const shape = new Sheet(),
    street = new Sheet(),
    mark = new Sheet()
  const h = (x, z) => elevation(tile, x, z)
  const n = coarse ? 8 : 24,
    d = SIZE / n
  const at = (i, j) => {
    const x = tile.ox + i * d,
      z = tile.oz + j * d
    return [x, h(x, z) - 0.13, z]
  }
  const tint =
    Math.hypot(tile.ox, tile.oz) < 1400
      ? '#978c7e'
      : tile.buildings.length > 240
        ? '#8d8a77'
        : tile.buildings.length > 45
          ? '#859a54'
          : '#6a9046'
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) shape.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), tint)
  for (const a of tile.park) shape.cover(a, (x, z) => h(x, z) - 0.045, '#72ad45')
  for (const a of tile.water) shape.cover(a, (x, z) => h(x, z) - 0.024, '#429ab9')
  const nodes = new Map()
  for (const { width, pts: a } of tile.roads) {
    if (coarse || width < 7) continue
    for (const i of [0, a.length - 2]) {
      const id = Math.round(a[i]) + ',' + Math.round(a[i + 1])
      nodes.set(id, (nodes.get(id) || 0) + 1)
    }
  }
  for (const { width, pts: a } of tile.roads) {
    for (let k = 2; k < a.length; k += 2) {
      const startX = a[k - 2],
        startZ = a[k - 1],
        vx = a[k] - startX,
        vz = a[k + 1] - startZ
      const len = Math.hypot(vx, vz)
      const n = Math.max(1, Math.ceil(len / (coarse ? 60 : 16)))
      if (!coarse && width >= 8 && len > 25)
        for (const dir of [1, -1]) {
          const i = dir > 0 ? k - 2 : k
          if (i !== 0 && i !== a.length - 2) continue
          if ((nodes.get(Math.round(a[i]) + ',' + Math.round(a[i + 1])) || 0) < 3) continue
          const x = a[i] + (dir * vx * 8) / len,
            z = a[i + 1] + (dir * vz * 8) / len
          for (let off = -width * 0.5 + 0.72; off < width * 0.5 - 0.32; off += 0.94)
            ribbon(
              mark,
              h,
              x,
              z,
              x + (dir * vx * 2.95) / len,
              z + (dir * vz * 2.95) / len,
              0.25,
              0.154,
              '#efe4d3',
              off,
            )
        }
      for (let j = 0; j < n; j++) {
        const x = startX + (vx * j) / n,
          z = startZ + (vz * j) / n,
          X = startX + (vx * (j + 1)) / n,
          Z = startZ + (vz * (j + 1)) / n
        const way = width < 6
        if (!coarse && !way) ribbon(street, h, x, z, X, Z, width * 0.5 + 1.82, 0.036, '#b4aa99', 0, 0.64)
        ribbon(street, h, x, z, X, Z, width * 0.5, 0.083, way ? '#a19586' : '#555961', 0, 0.43)
        if (!coarse && !way) {
          if (width >= 10)
            for (const part of [-1, 1]) ribbon(mark, h, x, z, X, Z, 0.068, 0.117, '#dbae56', part * 0.129)
          if (width >= 8)
            for (const part of [-1, 1])
              ribbon(mark, h, x, z, X, Z, 0.054, 0.122, '#ded8ba', part * (width * 0.5 - 0.29))
        }
      }
    }
  }
  return [shape.mesh(flat), street.mesh(asphalt), mark.mesh(stripe)]
}
function houses(tile, material, lod) {
  const walls = new Sheet(),
    roof = new Sheet(),
    units = []
  const topPalette = ['#927260', '#73615c', '#596777', '#616572', '#947767', '#7f7473']

  for (const b of tile.buildings) {
    const { area, height: h, salt, polygon, minX, maxX, minZ, maxZ } = b
    if ((lod === 2 && h < 16) || (lod === 1 && area < 18 && h < 5)) continue
    const base = elevation(tile, (minX + maxX) / 2, (minZ + maxZ) / 2)
    const cityHall = minX < 0 && maxX > 0 && minZ < 0 && maxZ > 0 && area > 11000
    const mid = h > 45,
      high = cityHall ? base + 48 : base + h
    if (!lod && !cityHall && h > 15 && area > 290) {
      const cx = (minX + maxX) * 0.5,
        cz = (minZ + maxZ) * 0.5,
        w = Math.min(10, (maxX - minX) * 0.21),
        d = Math.min(11, (maxZ - minZ) * 0.16)
      if (
        contained(cx, cz, polygon) &&
        contained(cx + w * 0.55, cz + d * 0.55, polygon) &&
        contained(cx - w * 0.55, cz - d * 0.55, polygon)
      ) {
        units.push([cx, high + 0.72, cz, w, 1.65, d, '#65747b', -0.15])
        units.push([cx, high + 1.6, cz, w + 0.24, 0.34, d + 0.22, '#b4b7ad', -0.15])
        units.push([cx, high + 1.9, cz, w * 0.56, 0.28, d * 0.67, '#485665', -0.15])
        if (w > 4)
          for (let j = -3; j <= 3; j++) {
            units.push([
              cx + w * j * 0.07,
              high + 2.08,
              cz + j * 0.07 * w * 0.15,
              0.12,
              0.07,
              d * 0.65,
              '#969995',
              -0.15,
            ])
          }
      }
    }
    const style = cityHall ? 3 : Math.min(3, Math.floor(salt * 4))
    const tint = new T.Color(cityHall ? '#fff8e7' : mid ? '#edfaff' : '#ffffff').multiplyScalar(
      0.82 + salt * 0.23,
    )
    for (const a of polygon) {
      let sum = 0
      for (let k = 0, l = a.length - 2; k < a.length; l = k, k += 2) sum += a[l] * a[k + 1] - a[k] * a[l + 1]
      for (let k = 0, l = a.length - 2; k < a.length; l = k, k += 2) {
        const x = a[l],
          z = a[l + 1],
          X = a[k],
          Z = a[k + 1],
          width = Math.hypot(X - x, Z - z)
        if (width < 0.04) continue
        const aY = elevation(tile, x, z) - 0.6,
          bY = elevation(tile, X, Z) - 0.6
        const total = high - base
        const section = (y0, y1, first, texture, count) => {
          const i = walls.pos.length / 3,
            u =
              texture >= 9
                ? Math.max(0.25, Math.round((width / 8) * 4) * 0.25)
                : first
                  ? Math.max(1, Math.round(width / 8))
                  : Math.max(1, Math.round(width / 9))
          const c = tint.clone().multiplyScalar(first ? 0.71 : 0.96)
          walls.vertex(x, first ? aY : y0, z, c, 0, 0, texture)
          walls.vertex(X, first ? bY : y0, Z, c, u, 0, texture)
          walls.vertex(X, y1, Z, tint, u, count, texture)
          walls.vertex(x, y1, z, tint, 0, count, texture)
          if (sum < 0) walls.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
          else walls.indices.push(i, i + 2, i + 1, i, i + 3, i + 2)
        }
        const bottom = total >= 12 ? base + 7.2 : high
        section(base, bottom, true, cityHall ? 12 : mid ? 9 + (style % 3) : style + 1, 1)
        if (bottom < high)
          section(
            bottom,
            high,
            false,
            cityHall ? 12 : h > 24 ? 9 + (style % 3) : style + 5,
            Math.max(1, Math.round((high - bottom) / 7.9)),
          )
      }
    }
    roof.cover(polygon, () => high, cityHall ? '#576272' : topPalette[Math.floor(salt * topPalette.length)])
  }
  const sides = walls.mesh(material),
    top = roof.mesh(flat)
  if (sides) sides.castShadow = true
  return [sides, top, units.length ? instances(new T.BoxGeometry(), units) : null]
}
// City Hall. The attached wings follow the surveyed perimeter below.
// The tower, dormers and stonework are original interpretations.
function landmarks(t) {
  if (t.x !== -1 || t.z !== 0) return
  const group = new T.Group(),
    h = elevation(t, -7, 0)
  const blocks = [],
    turrets = [],
    arches = []
  const sand = '#e9dec6',
    stone = '#b7b19f',
    copper = '#4b7173',
    slate = '#344650',
    gold = '#ecc17b',
    glass = '#355062'
  const box = (x, y, z, w, l, d, c, theta = 0) => blocks.push([x, h + y, z, w, l, d, c, theta])
  const tower = (x, y, z, w, l, d, c) => turrets.push([x, h + y, z, w, l, d, c])
  const x = 0,
    z = -32
  box(x, 65, z, 23, 44, 23, sand)
  box(x, 91, z, 20, 17, 20, '#d7d2bf')
  for (const y of [48, 51, 63, 69, 72, 77, 93, 97, 101, 115, 117, 121, 130, 133, 140]) {
    const span = y >= 130 ? 13 : y >= 115 ? 17 : y >= 98 ? 20 : 24
    box(x, y, z, span, 1.2, span, y === 93 || y === 101 || y === 115 || y === 72 ? copper : stone)
    box(x, y + 0.72, z, span + 0.75, 0.33, span + 0.75, sand)
  }
  box(x, 107, z, 16, 22, 16, sand)
  tower(x, 125, z, 9, 15, 9, stone)
  tower(x, 135, z, 6.6, 15, 6.6, copper)
  tower(x, 145, z, 4.4, 10, 4.4, stone)
  for (const s of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(x + s * 10, 75, z + b * 10, 2.9, 48, 2.9, sand)
      box(x + s * 8, 108, z + b * 8, 1.7, 24, 1.7, sand)
      tower(x + s * 8, 123, z + b * 8, 2.4, 11, 2.4, copper)
      tower(x + s * 10, 98, z + b * 10, 2.1, 8, 2.1, copper)
      box(x + s * 10, 103, z + b * 10, 0.36, 3, 0.36, gold)
    }
    for (const axis of [true, false]) {
      const facade = (u, y, r, w, l, d, col) =>
        box(x + (axis ? r * s : u), y, z + (axis ? u : r * s), axis ? d : w, l, axis ? w : d, col)
      for (const i of [-1, 0, 1]) {
        facade(i * 5, 59, 11.68, 2.6, 10, 0.38, glass)
        facade(i * 5, 59, 11.96, 0.22, 10, 0.26, stone)
        facade(i * 4, 108, 8.14, 2, 11, 0.3, slate)
        facade(i * 4, 108, 8.34, 0.26, 11, 0.23, stone)
      }
      for (const i of [-1, 1])
        for (const d of [6.8, 8.3]) {
          facade(i * d, 60, 11.88, 0.76, 18, 0.85, sand)
          facade(i * (d - 1.1), 107, 8.43, 0.75, 15, 0.8, sand)
        }
      for (const [r, d, col] of [
        [7.3, 11.65, slate],
        [6.9, 11.75, gold],
        [6.6, 11.85, '#fff3dc'],
      ]) {
        const clock = new T.Mesh(
          new T.CircleGeometry(r, 48),
          new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }),
        )
        clock.position.set(x + (axis ? d * s : 0), h + 84, z + (axis ? 0 : d * s))
        if (axis) clock.rotation.y = Math.PI / 2
        group.add(clock)
      }
      for (let j = 0; j < 60; j++) {
        const a = (j * Math.PI) / 30,
          large = j % 5 === 0
        const q = new T.Object3D()
        q.position.set(
          x + (!axis ? Math.sin(a) * 5.9 : 12 * s),
          h + 84 + Math.cos(a) * 5.9,
          z + (axis ? Math.sin(a) * 5.9 : 12 * s),
        )
        q.rotation.order = 'YXZ'
        q.rotation.y = axis ? -Math.PI / 2 : 0
        q.rotation.z = -a
        arches.push([q.position, q.rotation, large ? 0.32 : 0.14, large ? 1.06 : 0.44, 0.12, slate])
      }
      for (const [a, len] of [
        [-0.86, 3.6],
        [1.12, 5],
      ]) {
        const pos = new T.Vector3(
          x + (axis ? 12.16 * s : (Math.sin(a) * len) / 2),
          h + 84 + (Math.cos(a) * len) / 2,
          z + (axis ? (Math.sin(a) * len) / 2 : 12.16 * s),
        )
        arches.push([pos, new T.Euler(0, axis ? -Math.PI / 2 : 0, -a, 'YXZ'), 0.45, len, 0.28, '#283744'])
      }
      facade(0, 84, 12.28, 0.97, 0.97, 0.5, slate)
    }
  }
  // Crown and finial
  tower(x, 151, z, 2.9, 5, 2.9, slate)
  tower(x, 156, z, 1.9, 7, 1.9, '#28424c')
  box(x, 160, z, 1.45, 2.9, 1.45, '#223c46')
  box(x, 161, z, 3.2, 0.38, 3.2, '#213540')
  const theta = -0.154
  const wing = (u, v, y, w, l, d, col) =>
    box(
      -7 + u * Math.cos(theta) + v * Math.sin(theta),
      y,
      20 + v * Math.cos(theta) - u * Math.sin(theta),
      w,
      l,
      d,
      col,
      theta,
    )
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const u = i * 55,
        v = j * 54
      wing(u, v, 44, 23, 9, 23, sand)
      wing(u, v, 49, 24, 1.3, 24, stone)
      for (let k = 0; k < 10; k++) wing(u, v, 49.8 + k * 0.94, 23 - k * 1.03, 1.05, 23 - k * 1.03, slate)
      wing(u, v, 59.4, 14, 0.65, 14, copper)
      wing(u, v, 61, 0.38, 4, 0.38, gold)
      for (const a of [-1, 0, 1]) {
        wing(u + a * 5, v + j * 10.35, 52.7, 3.9, 5.6, 3.4, sand)
        wing(u + a * 5, v + j * 12, 52.4, 2.1, 3.46, 0.25, glass)
        wing(u + i * 10.35, v + a * 5, 52.7, 3.4, 5.6, 3.9, sand)
        wing(u + i * 12, v + a * 5, 52.4, 0.25, 3.46, 2.1, glass)
      }
    }
    for (const j of [-1, 1])
      for (let k = 0; k < 7; k++) {
        wing(30 * j, i * 54, 48 + k * 0.86, 32, 0.96, 19 - k * 1.22, slate)
        wing(i * 54, 30 * j, 48 + k * 0.86, 19 - k * 1.22, 0.96, 32, slate)
      }
    for (let j = -5; j <= 5; j++) {
      if (Math.abs(j) < 2) continue
      for (const d of [-1, 1]) {
        wing(j * 7.4, i * 54 + 8.95 * d, 50, 3.3, 5, 2.6, sand)
        wing(j * 7.4, i * 54 + 10.32 * d, 50, 1.85, 3, 0.25, glass)
        wing(i * 54 + d * 8.95, j * 7.4, 50, 2.6, 5, 3.3, sand)
        wing(i * 54 + d * 10.32, j * 7.4, 50, 0.25, 3, 1.85, glass)
      }
    }
  }
  group.add(instances(new T.BoxGeometry(), blocks), instances(new T.CylinderGeometry(0.6, 1, 1, 12), turrets))
  const detail = instances(
    new T.BoxGeometry(),
    arches.map(([p, r, w, l, d, c]) => [p.x, p.y, p.z, w, l, d, c]),
  )
  const tmp = new T.Object3D()
  arches.forEach(([p, r, w, l, d], i) => {
    tmp.position.copy(p)
    tmp.rotation.copy(r)
    tmp.scale.set(w, l, d)
    tmp.updateMatrix()
    detail.setMatrixAt(i, tmp.matrix)
  })
  group.add(detail)
  return group
}
function instances(geo, items) {
  const mat = new T.MeshLambertMaterial({ flatShading: true })
  const field = new T.InstancedMesh(geo, mat, items.length)
  const obj = new T.Object3D()
  for (let i = 0; i < items.length; i++) {
    const [x, y, z, w, h, d, c, yaw = 0] = items[i]
    obj.position.set(x, y, z)
    obj.rotation.y = yaw
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    field.setMatrixAt(i, obj.matrix)
    field.setColorAt(i, new T.Color(c))
  }
  field.castShadow = true
  field.receiveShadow = true
  return field
}
function dressing(tile, lod) {
  const g = new T.Group(),
    r = random((tile.x + 512) * 1373 + (tile.z + 400) * 771)
  const foliage = [],
    posts = [],
    details = []
  const green = tile.buildings.length < 200
  function tree(x, z) {
    const y = elevation(tile, x, z),
      w = 1.44 + r() * 1.26
    posts.push([x, y + w, z, 0.19, w * 2, 0.22, '#57402e'])
    for (let i = 0; i < 4; i++)
      foliage.push([
        x + (r() - 0.5) * w,
        y + w * (2.06 + r() * 0.53),
        z + (r() - 0.5) * w,
        w * 0.88,
        w * 0.78,
        w * 0.79,
        (Math.round(x + z) % 3 === 0
          ? ['#87382e', '#bc4c2d', '#e98a26', '#ffba46']
          : ['#286858', '#518445', '#729c39', '#b3ba3b'])[i],
        r() * 4,
      ])
  }
  if (lod < 2) {
    for (const { width, pts: a } of tile.roads) {
      for (let i = 2; i < a.length; i += 2) {
        const dx = a[i] - a[i - 2],
          dz = a[i + 1] - a[i - 1],
          len = Math.hypot(dx, dz)
        if (len < 13 || width < 6) continue
        for (let k = 6; k < len; k += green ? 24 : 34) {
          const off = (width * 0.5 + 0.84) * (r() > 0.5 ? 1 : -1)
          const x = a[i - 2] + (dx * k) / len + (off * dz) / len,
            z = a[i - 1] + (dz * k) / len - (off * dx) / len
          if (r() > 0.45) tree(x, z)
          else if (!lod) {
            const y = elevation(tile, x, z)
            posts.push([x, y + 2.64, z, 0.128, 5.38, 0.128, '#253e46'])
            details.push([x, y + 5.22, z, 0.57, 0.64, 0.56, '#ffe0a3'])
            details.push([x, y + 5.61, z, 0.7, 0.16, 0.7, '#1a323d'])
          }
        }
      }
    }
    for (const poly of tile.park) {
      for (let i = 0; i < 128; i++) {
        const x = tile.ox + r() * SIZE,
          z = tile.oz + r() * SIZE
        if (contained(x, z, poly)) tree(x, z)
      }
    }
    if (green)
      for (let i = 0; i < (lod ? 23 : 70); i++) {
        const x = tile.ox + r() * SIZE,
          z = tile.oz + r() * SIZE
        if (
          (roadPoint({ x, z }, [tile])?.range ?? 100) > 10 &&
          !tile.water.some((q) => contained(x, z, q)) &&
          !tile.buildings.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
        )
          tree(x, z)
      }
  }
  if (posts.length) g.add(instances(new T.CylinderGeometry(0.76, 1, 1, 6), posts))
  if (details.length) g.add(instances(new T.BoxGeometry(), details))
  if (foliage.length) g.add(instances(new T.SphereGeometry(1, lod ? 5 : 7, lod ? 3 : 5), foliage))
  return g
}
const disposePiece = (group) => {
  group.removeFromParent()
  group.traverse((m) => {
    if (m.geometry) m.geometry.dispose()
    if (m.isInstancedMesh) m.dispose()
    if (m.material && !m.material.userData?.persistent) m.material.dispose()
  })
}

export class Philly {
  constructor(art) {
    this.surface = architecture(art)
    for (const mat of [flat, stripe, asphalt, this.surface]) mat.userData.persistent = true
    this.group = new T.Group()
    this.horizon = new T.Mesh(new T.PlaneGeometry(2200, 2200), new T.MeshBasicMaterial({ color: 0xabccdc }))
    this.horizon.rotation.x = -Math.PI / 2
    this.group.add(this.horizon)
    this.live = new Map()
    this.active = ''
    this.rev = 0
  }
  async focus(s, point, current = () => true) {
    const [a, b] = tileOf(point),
      id0 = cellId(a, b)
    const id = ++this.rev
    const tiles = await cache.around(point)
    if (id !== this.rev || !current()) return false
    // Load the destination first. Outer geometry appears only within the local detail radius.
    tiles.sort((u, v) => Math.hypot(u.x - a, u.z - b) - Math.hypot(v.x - a, v.z - b))
    const target = new Set(tiles.map((q) => q.id))
    for (const [key, cell] of this.live)
      if (!target.has(key)) {
        disposePiece(cell.group)
        this.live.delete(key)
      }
    for (const tile of tiles) {
      const lod = tile.id === id0 ? 0 : Math.hypot(tile.x - a, tile.z - b) > 1 ? 1 : 0
      if (this.live.get(tile.id)?.lod === lod) continue
      if (this.live.has(tile.id)) disposePiece(this.live.get(tile.id).group)
      const group = new T.Group()
      const meshes = [
        ...groundSheet(tile, lod),
        ...houses(tile, this.surface, lod),
        landmarks(tile),
        dressing(tile, lod),
      ]
      for (const m of meshes) if (m) group.add(m)
      this.group.add(group)
      this.live.set(tile.id, { tile, group, lod })
    }
    s.mapError = false
    s.tiles = tiles
    this.active = id0
    this.loading = ''
    return true
  }
  async arrive(s, destination, current = () => true) {
    ++this.rev
    this.loading = ''
    this.retry = 0
    let data = await cache.around(destination)
    let at = landing(destination, data)
    if (!at) {
      data = await cache.around(destination, 3)
      at = landing(destination, data)
    }
    if (!at) throw Error('No road here. Pick a nearby place.')
    if (!current() || !(await this.focus(s, at, current))) return
    s.p.x = at.x
    s.p.z = at.z
    s.p.speed = 0
    s.p.y = 0
    s.p.vy = 0
    s.p.yaw = s.view = at.yaw
    s.pin = null
    s.p.alt = 0
    s.flying = false
    s.car = false
    s.road = at
    s.county = countyAt(at) || destination.county || nearestPlace(at).county
    s.street = at.name
    s.regionLabel = destination.name || nearestPlace(at).name
    s.lastSafe = { x: at.x, z: at.z, yaw: at.yaw }
    const auto = {
      x: at.x + Math.sin(at.yaw) * 8 + Math.cos(at.yaw) * 2.2,
      z: at.z - Math.cos(at.yaw) * 8 + Math.sin(at.yaw) * 2.2,
      yaw: at.yaw,
    }
    s.parked = solidAt(s.tiles, auto.x, auto.z) ? [] : [auto]
    s.savedAt = destination.index
    s.visitClock = 0
    s.camY = undefined
  }
  ground(p) {
    const cell = this.live.get(cellId(...tileOf(p)))
    return elevation(cell?.tile, p.x, p.z)
  }
  stream(s) {
    const id = cellId(...tileOf(s.p))
    if (id !== this.active && !this.loading && s.t >= (this.retry || 0)) {
      this.loading = id
      this.focus(s, s.p).catch(() => {
        this.retry = s.t + 3
        this.loading = ''
        s.mapError = true
      })
    }
  }
  dispose() {
    ++this.rev
    for (const cell of this.live.values()) disposePiece(cell.group)
    this.live.clear()
    this.surface.dispose()
    this.horizon.geometry.dispose()
    this.horizon.material.dispose()
  }
}

// Ambient traffic uses the nearby centreline polylines. The game keeps the racing lane clear.
export function streetLife(world, s, dt) {
  const { p, t } = s
  if (s.flying && p.alt > 95) return
  if (!s.lifeAt || dist(p, s.lifeAt) > 58 || s.lifeTiles !== s.tiles) {
    s.lifeAt = { x: p.x, z: p.z }
    s.lifeTiles = s.tiles
    s.lifeRoutes = []
    for (const tile of s.tiles)
      for (const { width, pts: a } of tile.roads) {
        if (width < 7) continue
        let length = 0,
          best = Infinity
        const points = []
        for (let i = 0; i < a.length; i += 2) {
          if (i) length += Math.hypot(a[i] - a[i - 2], a[i + 1] - a[i - 1])
          const q = { x: a[i], z: a[i + 1], at: length }
          best = Math.min(best, dist(q, p))
          points.push(q)
        }
        if (length < 30 || best > 175) continue
        const seed = Math.abs(Math.floor(a[0] * 41 + a[1] * 19)) % 997
        s.lifeRoutes.push({ points, best, width, length, seed })
      }
    s.lifeRoutes.sort((a, b) => a.best - b.best)
    s.lifeRoutes.length = Math.min(world.small ? 10 : 18, s.lifeRoutes.length)
  }
  let walkers = 0
  for (const { points, width, length, seed } of s.lifeRoutes) {
    const sample = (along, side, offset) => {
      const step = side > 0 ? along : length - along
      let i = 1
      while (i < points.length - 1 && points[i].at < step) i++
      const a = points[i - 1],
        b = points[i]
      const angle = bearing(a, b) + (side < 0 ? Math.PI : 0),
        amount = (step - a.at) / Math.max(0.001, b.at - a.at)
      return {
        x: a.x + (b.x - a.x) * amount + Math.cos(angle) * offset,
        z: a.z + (b.z - a.z) * amount + Math.sin(angle) * offset,
        yaw: angle,
      }
    }
    const side = seed % 2 ? 1 : -1
    const v = sample((seed * 7.3 + t * (5.7 + (seed % 6))) % length, side, width * 0.224)
    const d = dist(v, p)
    if (!s.run && d > 6 && d < (world.small ? 78 : 140) && !solidAt(s.tiles, v.x, v.z)) {
      world.vehicle(
        v,
        [0x9eaeb2, 0x153647, 0x2d6577, 0x902e35, 0xd8ba82, 0xf1d7aa][seed % 6],
        10,
        world.philly.ground(v) + 0.12,
      )
    }
    if (s.flying || walkers >= (world.small ? 2 : 4)) continue
    const time = (seed * 0.39 + t * 1.14) % (length * 2)
    const w = sample(time > length ? length * 2 - time : time, side, width * 0.5 + 1.12)
    if (time > length) w.yaw += Math.PI
    if (dist(w, p) > 58 || solidAt(s.tiles, w.x, w.z)) continue
    world.human(
      4,
      w,
      dt,
      'Walk',
      0.83,
      world.philly.ground(w) - 0.065,
      [0x021222, 0x321108, 0x19250a, 0x061528][seed % 4],
      0.94 + (seed % 6) * 0.016,
    )
    walkers++
  }
}
