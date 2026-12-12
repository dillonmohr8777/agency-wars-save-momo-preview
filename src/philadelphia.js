import { streetSurface, stoneAndGrass, trees, texture, time, sun } from './surfaces.js'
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
import { clockFaces, eastPortal, limestone, signalGraphics } from './philly-civic.js'
import { serviceDeck, shopRow, plaza } from './philly-blocks.js'
import { makeNeighbor } from './neighbors.js'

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
    if (this.lanes) g.setAttribute('laneProfile', new T.Float32BufferAttribute(this.lanes, 2))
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
const flat = stoneAndGrass()
// Reflective road paint still takes light and shadow. Let some of the aggregate
// show through so the lane markings sit in the road instead of floating on it.
const stripe = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
stripe.onBeforeCompile = (shader) => {
  shader.uniforms.grit = { value: texture('grain', false) }
  shader.uniforms.dayAmount = sun
  shader.vertexShader =
    'varying vec2 roadPoint;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nroadPoint = position.xz;',
    )
  shader.fragmentShader =
    'uniform sampler2D grit; uniform float dayAmount; varying vec2 roadPoint;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec2 grain = texture2D(grit,roadPoint*.31).rg;
      float wear = smoothstep(.05,.24,length(grain-.5));
      outgoingLight *= 1.03 - wear*.56;
      outgoingLight += diffuseColor.rgb*(.09+.18*(1.-dayAmount));
      #include <opaque_fragment>
    `,
    )
}
// Tar, standing seams and mineral aggregate. Use a dedicated roof surface:
// the ground shader interprets cool grey metal and copper as lawns and water.
const rooftop = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
rooftop.onBeforeCompile = (shader) => {
  shader.uniforms.sheet = { value: texture('road') }
  shader.vertexShader =
    'varying vec2 capPoint;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ncapPoint=mat2(.987,-.16,.16,.987)*position.xz;',
    )
  shader.fragmentShader =
    'uniform sampler2D sheet; varying vec2 capPoint;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec2 p = capPoint/vec2(1.6,6.4);
      vec2 seam = abs(fract(p)-.5), blur = max(fwidth(p),vec2(.003));
      vec2 line = (1.-smoothstep(vec2(.0),blur+.015,seam))*min(vec2(1.),.064/blur);
      vec3 rough = texture2D(sheet,capPoint*.081).rgb;
      outgoingLight *= (.72+rough*3.4)*(1.-.37*max(line.x,line.y));
      #include <opaque_fragment>
    `,
    )
}
function architecture(map) {
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float tileSlot; varying float faceIndex; varying vec3 facePoint, faceNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n faceIndex=tileSlot; facePoint=position; faceNormal=normal;',
      )
    shader.fragmentShader =
      'varying float faceIndex; varying vec3 facePoint, faceNormal;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    float part=floor(faceIndex+.5)-1.;
    vec2 repeatUV=vMapUv;
    vec2 f=mix(vec2(.006),vec2(.994),fract(repeatUV));
    vec2 coord=vec2((mod(part,4.)+f.x)*.25, part<3.5?f.y*.427:.431+f.y*.564);
    vec4 paint=textureGrad(map,coord,dFdx(repeatUV)*vec2(.25,.5),dFdy(repeatUV)*vec2(.25,.5));
    if(part>7.5){
      // Glass curtain walls, stone spandrels and arched windows share the city atlas draw call.
      bool landmark=part>10.5;
      vec2 cell=repeatUV*vec2(landmark?2.:3.,2.);
      vec2 a=fract(cell)-.5;
      vec2 fw=min(fwidth(cell)*.55,.26);
      vec2 grid=abs(a);
      float noise=fract(sin(dot(floor(cell),vec2(52.68,73.24)))*31453.91);
      float lit=step(.62+.32*dayAmount,noise);
      vec3 view=normalize(facePoint-cameraPosition);
      vec3 bounce=reflect(view,normalize(faceNormal));
      float sky=smoothstep(18.,179.,facePoint.y);
      float layer=floor(part+.1);
      // Reflect an opposing block at a virtual setback. The image moves with
      // the eye and bends subtly at individual panes, unlike a painted stripe.
      float facing=max(.32,abs(dot(view,faceNormal)));
      vec3 opposite=facePoint+bounce*(36./facing);
      vec2 projected=vec2(opposite.x+opposite.z,opposite.y)+vec2(noise*.45);
      float strata=floor(projected.x/38.);
      float height=28.+78.*fract(strata*.347+sin(strata)*.13);
      float openSky=smoothstep(height-1.,height+2.,projected.y);
      float sunSide=clamp(dot(bounce,vec3(-.59,.51,-.62)),0.,1.);
      vec3 blueSky=mix(vec3(.64,.73,.84),vec3(.095,.32,.61),smoothstep(.0,.73,bounce.y));
      vec3 reflected=mix(vec3(.028,.068,.112),vec3(.27,.41,.52),sky*.75);
      reflected*=.79+.32*smoothstep(.05,.22,abs(fract(projected.y*.272)-.5));
      reflected=mix(reflected,blueSky,openSky);
      reflected+=vec3(1.,.64,.32)*pow(sunSide,16.)*1.8;
      vec3 shade=reflected*(.68+.45*noise)*mix(.28,1.,dayAmount);
      vec3 office=mix(vec3(.84,.48,.21),vec3(.92,.76,.54),fract(noise*13.));
      float blinds=step(.25,noise)*smoothstep(-.37,.32,a.y+.17*sin(a.x*2.));
      office*=.32+.38*blinds+.46*smoothstep(.21,.29,a.y);
      office*=.71+.29*smoothstep(.01,.08,abs(a.x));
      vec3 lighted=mix(shade,office,lit*.77);
      vec3 border=vec3(.048,.086,.115);
      vec2 size=vec2(.478,.411);
      if(layer==9.){size=vec2(.374,.345);border=vec3(.60,.56,.48);}
      if(layer==10.){size=vec2(.454,.336);border=vec3(.14,.134,.118);lighted*=vec3(1.17,.91,.76);}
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
      glass*=1.-.31*smoothstep(.16,.47,a.y);
      vec3 panes=textureGrad(map,vec2((2.+f.x)*.25,.431+f.y*.564),dFdx(repeatUV)*vec2(.25,.56),dFdy(repeatUV)*vec2(.25,.56)).rgb;
      vec3 marble=textureGrad(map,vec2((1.+f.x)*.25,.431+f.y*.564),dFdx(repeatUV)*vec2(.25,.56),dFdy(repeatUV)*vec2(.25,.56)).rgb;
      glass=landmark?mix(glass,marble*vec3(1.44,1.53,1.62),.84):mix(glass,panes*vec3(.88,1.12,1.3),.24);
      paint=vec4(glass,1.);
    }
    float h=facePoint.y;
    float occlusion=.83+.20*smoothstep(12.,57.,h);
    vec2 wallUv=vec2(facePoint.x+.615*facePoint.z,h)*.255;
    vec3 weather=texture2D(brickLayer,wallUv).rgb;
    if(part>10.5)paint.rgb*=vec3(.83,.87,.94)+weather*.75;
    if(part<3.5){
      // Store glazing, recessed door and plinth shadows at walking height.
      float glass=1.-smoothstep(.09,.26,paint.r);
      float grazing=pow(1.-abs(dot(normalize(cameraPosition-facePoint),faceNormal)),3.);
      paint.rgb+=vec3(.024,.038,.057)*glass*(.42+grazing)*dayAmount;
      paint.rgb*=.56+.48*smoothstep(.07,.25,f.y);
    }
    diffuseColor.rgb*=paint.rgb*occlusion;

  `,
      )
    shader.uniforms.dayAmount = sun
    shader.uniforms.brickLayer = { value: texture('masonry') }
    shader.fragmentShader =
      'uniform float dayAmount; uniform sampler2D brickLayer;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float indoors=1.-smoothstep(.06,.4,dayAmount);
      vec3 lamp=diffuseColor.rgb;
      float mask=step(.082,lamp.r)*smoothstep(.02,.19,lamp.r-lamp.b);
      float landmark=step(11.5,faceIndex);
      outgoingLight+=(indoors+step(faceIndex,4.5)*.20)*lamp*mask*vec3(1.6,1.31,.83)*(1.-.85*landmark);
      outgoingLight+=indoors*landmark*lamp*vec3(.31,.28,.22);
      #include <opaque_fragment>
    `,
      )
  }
  return m
}
function roadSkin() {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pt; attribute vec2 laneProfile; varying vec2 lane;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n pt=position; lane=laneProfile;',
      )
    shader.fragmentShader =
      'varying vec3 pt; varying vec2 lane;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    outgoingLight=mineral(pt,outgoingLight,diffuseColor.rgb);
    if(lane.y>0.){
      float across=abs(lane.x);
      float width=lane.y*(lane.y>=6. ? .5 : 1.);
      float track=abs(abs(mod(across,width)-width*.5)-.85);
      float wear=(1.-smoothstep(.06,.41,track))*.115;
      float gutter=1.-smoothstep(.06,.92,lane.y-across);
      outgoingLight*=1.-wear-gutter*.44;
    }
    #include <opaque_fragment>
   `,
      )
    streetSurface(shader)
  }
  return m
}
const asphalt = roadSkin()
const occlusion = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.49 })
occlusion.userData.persistent = true
occlusion.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec2 corner;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncorner=position.xy*2.;')
  shader.fragmentShader =
    'varying vec2 corner;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    diffuseColor.a*=1.-smoothstep(.0,1.,length(corner));
    #include <opaque_fragment>
  `,
    )
}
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
  if (sheet.lanes) {
    const w = c === '#555961' ? half : 0
    sheet.lanes.push(-half, w, half, w, half, w, -half, w)
  }
}
function groundSheet(tile, coarse, h) {
  const shape = new Sheet(),
    street = new Sheet(),
    mark = new Sheet()
  street.lanes = []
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
  const nodes = coarse ? new Map() : crossingsOf(tile)
  for (const { width, pts: a } of tile.roads) {
    let travel = 0
    const junction = (i) => (nodes.get(nodeId(a, i))?.length || 0) >= 3
    // Segment boundaries often fall within the pedestrian crossing. Clip
    // paint by distance along the full road instead of its short end pieces.
    let roadLength = 0
    for (let i = 2; i < a.length; i += 2) roadLength += Math.hypot(a[i] - a[i - 2], a[i + 1] - a[i - 1])
    const inset = width >= 8 && roadLength > 26 ? 11.85 : 7.65
    const from = junction(0) ? inset : 0
    const to = roadLength - (junction(a.length - 2) ? inset : 0)
    for (let k = 2; k < a.length; k += 2) {
      const startX = a[k - 2],
        startZ = a[k - 1],
        vx = a[k] - startX,
        vz = a[k + 1] - startZ
      const len = Math.hypot(vx, vz)
      const n = Math.max(1, Math.ceil(len / (coarse ? 60 : 16)))
      if (!coarse && width >= 8 && roadLength > 26 && len > 7.5)
        for (const dir of [1, -1]) {
          const i = dir > 0 ? k - 2 : k
          if (i !== 0 && i !== a.length - 2) continue
          if (!junction(i)) continue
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
              0.265,
              0.125,
              '#eeeadd',
              off,
            )
          ribbon(
            mark,
            h,
            x + (dir * vx * 3.4) / len,
            z + (dir * vz * 3.4) / len,
            x + (dir * vx * 3.77) / len,
            z + (dir * vz * 3.77) / len,
            width * 0.24,
            0.122,
            '#edece5',
            width * 0.25,
          )
        }
      for (let j = 0; j < n; j++) {
        const x = startX + (vx * j) / n,
          z = startZ + (vz * j) / n,
          X = startX + (vx * (j + 1)) / n,
          Z = startZ + (vz * (j + 1)) / n
        const way = width < 6
        if (!coarse && !way) {
          // Separate sidewalks cannot break through the driving surface on
          // slopes. Leave the center of each intersection clear as well.
          const head = travel + (len * j) / n,
            tail = travel + (len * (j + 1)) / n
          const first = from ? Math.max(0, 7.02 - head) : 0
          const last = to < roadLength ? Math.max(0, tail - roadLength + 7.02) : 0
          if (tail - head > first + last)
            for (const side of [-1, 1])
              ribbon(
                street,
                h,
                x + (vx * first) / len,
                z + (vz * first) / len,
                X - (vx * last) / len,
                Z - (vz * last) / len,
                1.22,
                0.036,
                '#b4b2a7',
                side * (width * 0.5 + 1.16),
                0.35,
              )
        }
        ribbon(
          street,
          h,
          x,
          z,
          X,
          Z,
          width * 0.5,
          0.083,
          way ? '#a19586' : '#555961',
          0,
          Math.max(0.43, width * 0.126),
        )
        if (!coarse && !way && len > 0.02) {
          const a0 = Math.max(from, travel + (len * j) / n)
          const a1 = Math.min(to, travel + (len * (j + 1)) / n)
          if (a1 <= a0) continue
          const stripeAt = (off, half, col, b0 = a0, b1 = a1, level = 0.114) => {
            const f = (b0 - travel) / len,
              t = (b1 - travel) / len
            ribbon(
              mark,
              h,
              startX + vx * f,
              startZ + vz * f,
              startX + vx * t,
              startZ + vz * t,
              half,
              level,
              col,
              off,
              0.004,
            )
          }
          for (const sign of [-1, 1]) {
            const edge = sign * width * 0.5
            if (width >= 10) stripeAt(sign * 0.126, 0.058, '#f3ba48')
            if (width >= 8) stripeAt(edge - sign * 0.33, 0.052, '#e1ded0')
            if (width >= 12)
              for (let step = Math.floor(a0 / 10) * 10; step < a1; step += 10)
                if (step + 3 > a0)
                  stripeAt(edge * 0.5, 0.065, '#ece9dc', Math.max(step, a0), Math.min(step + 3, a1))
            // Raised granite curb and its shaded vertical reveal.
            const side = edge + sign * 0.084
            stripeAt(side, 0.105, '#b8b4a9', a0, a1, 0.204)
            const curb = (along, y) => {
              const cx = startX + (vx * (along - travel) - vz * edge) / len
              const cz = startZ + (vz * (along - travel) + vx * edge) / len
              return [cx, h(cx, cz) + y, cz]
            }
            mark.quad(curb(a0, 0.068), curb(a1, 0.068), curb(a1, 0.2), curb(a0, 0.2), '#706e69')
          }
        }
      }
      travel += len
    }
  }
  const layers = [shape.mesh(flat), street.mesh(asphalt), mark.mesh(stripe)]
  for (const mesh of layers) if (mesh) mesh.layers.set(1)
  return layers
}
function houses(tile, material, lod, grade) {
  const walls = new Sheet(),
    roof = new Sheet(),
    signs = [],
    crowns = [],
    units = []
  const topPalette = ['#63707b', '#726d65', '#5c6972', '#74808a', '#887b6d', '#807e7c']

  for (const b of tile.buildings) {
    const { area, height: h, salt, polygon, minX, maxX, minZ, maxZ } = b
    if ((lod === 2 && h < 16) || (lod === 1 && area < 18 && h < 5)) continue
    const base = grade((minX + maxX) / 2, (minZ + maxZ) / 2)
    const cityHall = minX < 0 && maxX > 0 && minZ < 0 && maxZ > 0 && area > 11000
    const mid = h > 45,
      setback = h > 193 ? h * 0.17 : h > 139 ? h * 0.077 : 0
    let high = cityHall ? base + 48 : base + h
    if ((!lod || setback) && !cityHall && h > 15 && area > 290) {
      const crowned = serviceDeck(setback ? crowns : units, b, high - setback, setback)
      if (crowned) high -= setback
    }
    const style = cityHall ? 3 : Math.min(3, Math.floor(salt * 4))
    const character = (style + Math.abs(Math.floor(minX * 0.11))) % 3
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
        const aY = grade(x, z) - 0.6,
          bY = grade(X, Z) - 0.6
        const total = high - base
        const section = (y0, y1, first, texture, count, start = 0, end = 1) => {
          const i = walls.pos.length / 3,
            u =
              texture >= 9
                ? Math.max(0.25, Math.round((width / 8) * 4) * 0.25)
                : first
                  ? Math.max(1, Math.round((width * (end - start)) / 8))
                  : Math.max(1, Math.round(width / 9))
          const c = tint.clone().multiplyScalar(first ? 0.71 : 0.96)
          const left = x + (X - x) * start,
            right = x + (X - x) * end,
            near = z + (Z - z) * start,
            far = z + (Z - z) * end
          walls.vertex(left, first ? aY + (bY - aY) * start : y0, near, c, 0, 0, texture)
          walls.vertex(right, first ? aY + (bY - aY) * end : y0, far, c, u, 0, texture)
          walls.vertex(right, y1, far, tint, u, count, texture)
          walls.vertex(left, y1, near, tint, 0, count, texture)
          if (sum < 0) walls.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
          else walls.indices.push(i, i + 2, i + 1, i, i + 3, i + 2)
        }
        const bottom = total >= 9 ? base + 5.7 : high
        const shop =
          mid && width > 5
            ? 1 + Math.floor((salt * 17 + Math.abs(Math.floor(x * 0.4 + z * 0.12))) % 4)
            : style + 1
        let shops
        if (
          !lod &&
          !cityHall &&
          mid &&
          area > 90 &&
          width > 8 &&
          a === polygon[0] &&
          (Math.hypot(x, z) < 560 || (width > 19 && salt < 0.37))
        ) {
          const count = Math.max(1, Math.round(width / 8))
          shops = Array.from({ length: count }, (_, i) => 1 + ((shop - 1 + i * 3 + Math.floor(i / 3)) % 4))
          for (let i = 0; i < count; i++) section(base, bottom, true, shops[i], 1, i / count, (i + 1) / count)
        } else section(base, bottom, true, cityHall ? 12 : width < 2.5 && total > 9 ? 10 : shop, 1)
        if (!lod && width >= 6 && area > 90 && total > 8 && a === polygon[0]) {
          const theta = Math.atan2(z - Z, X - x),
            centerX = (x + X) * 0.5,
            centerZ = (z + Z) * 0.5
          const color = cityHall
            ? '#b19e82'
            : shop === 3
              ? '#1e2f38'
              : shop === 2
                ? '#9c8b74'
                : shop === 1
                  ? '#4b4241'
                  : '#554033'
          units.push([centerX, bottom - 0.08, centerZ, width + 0.08, 0.23, 0.49, color, theta])
          units.push([centerX, high - 0.19, centerZ, width + 0.18, 0.4, 0.66, color, theta])
          units.push([centerX, high + 0.1, centerZ, width + 0.28, 0.18, 0.7, '#b0a99d', theta])
          if (cityHall) {
            for (const y of [9, 18, 32, 45.6]) {
              units.push([centerX, base + y, centerZ, width + 0.31, 0.56, 1.03, '#ac9f88', theta])
              units.push([centerX, base + y + 0.41, centerZ, width + 0.37, 0.24, 1.25, '#dfd4bd', theta])
            }
          } else if (mid && width > 8) {
            const count = Math.max(1, Math.round(width / 8))
            const face = theta + (sum > 0 ? Math.PI : 0)
            if (shops) {
              shopRow(
                units,
                signs,
                centerX,
                centerZ,
                face,
                width,
                base,
                Math.abs(Math.floor(x + z)),
                sum > 0 ? shops.reverse() : shops,
              )
            }
            for (let n = 0; n <= count; n++) {
              const u = n / count
              const xx = x + (X - x) * u,
                zz = z + (Z - z) * u
              units.push([xx, base + 2.65, zz, 0.3, 5.9, 0.57, color, theta])
              units.push([xx, base + 0.41, zz, 0.53, 1.07, 0.62, '#453d34', theta])
            }
            if (h > 60) {
              const trim = character === 1 ? '#c3bba4' : character === 2 ? '#876a4c' : '#526675'
              const pierCount = Math.round(width / 12)
              for (let n = 0; n <= pierCount; n++) {
                const u = n / pierCount
                units.push([
                  x + (X - x) * u,
                  (high + bottom) * 0.5,
                  z + (Z - z) * u,
                  character === 1 ? 0.62 : 0.27,
                  high - bottom,
                  0.64,
                  trim,
                  theta,
                ])
              }
              for (const y of [bottom + 1.23, high - 3.54])
                units.push([centerX, y, centerZ, width + 0.26, 0.47, 0.71, trim, theta])
            }
          }
        }
        if (bottom < high)
          section(
            bottom,
            high,
            false,
            cityHall ? 12 : h > 48 ? 9 + character : style + 5,
            Math.max(1, Math.round((high - bottom) / 6.85)),
          )
      }
    }
    roof.cover(polygon, () => high, cityHall ? '#576272' : topPalette[Math.floor(salt * topPalette.length)])
  }
  const sides = walls.mesh(material),
    top = roof.mesh(rooftop)
  if (sides) sides.castShadow = true
  return [
    sides,
    top,
    cluster(units),
    crowns.length ? instances(new T.BoxGeometry(), crowns) : null,
    signs.length ? streetSigns(signs) : null,
  ]
}
// City Hall. The attached wings follow the surveyed perimeter below.
// The tower, dormers and stonework are original interpretations.
function landmarks(t) {
  if (t.x !== -1 || t.z !== 0) return
  const group = new T.Group(),
    h = elevation(t, -7, 0)
  const blocks = [],
    turrets = [],
    plaque = eastPortal(blocks, h)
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
  tower(x, 125, z, 10.8, 15, 10.8, slate)
  tower(x, 135, z, 7.8, 15, 7.8, copper)
  tower(x, 145, z, 5.4, 10, 5.4, slate)
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    for (const [height, radius, span] of [
      [125, 8.43, 13],
      [135, 6.3, 10],
      [145, 4.26, 9],
    ]) {
      blocks.push([
        x + radius * Math.sin(a),
        h + height,
        z + radius * Math.cos(a),
        0.48,
        span,
        0.71,
        i % 3 ? stone : sand,
        a,
        0,
        -0.22,
      ])
    }
  }
  for (const y of [120, 125, 129, 136, 141, 148]) {
    const r = y < 130 ? 10 - (y - 120) * 0.23 : y < 141 ? 7.2 : 5.7 - (y - 141) * 0.22
    tower(x, y, z, r, 0.85, r, gold)
  }
  for (const s of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(x + s * 10, 75, z + b * 10, 2.9, 48, 2.9, sand)
      box(x + s * 8, 108, z + b * 8, 1.7, 24, 1.7, sand)
      for (const [r, y] of [
        [8, 119],
        [10, 94],
      ]) {
        const tx = x + s * r,
          tz = z + b * r
        tower(tx, y + 1.33, tz, 2.39, 4, 2.39, stone)
        tower(tx, y + 4.2, tz, 2.06, 3.6, 2.06, copper)
        tower(tx, y + 6.6, tz, 1.31, 2.19, 1.31, slate)
        tower(tx, y + 8.73, tz, 0.33, 3.93, 0.33, gold)
      }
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
      // Glazed belfry, paired piers and copper louvres.
      for (const sign of [-1, 1]) {
        for (const off of [8.15, 9.79]) {
          facade(off * sign, 84, 11.74, 1.05, 16, 0.94, stone)
          facade(off * sign, 84, 12.21, 0.5, 15, 0.18, sand)
          facade(off * sign, 91.34, 11.92, 1.61, 1.07, 1.32, sand)
        }
        for (const tier of [96.5, 116.3]) {
          for (let j = 1; j <= 8; j++)
            facade(j * sign * 1.1, tier, tier > 100 ? 8.64 : 10.63, 0.47, 0.84, 0.63, sand)
        }
      }
      for (let j = -4; j <= 4; j++) facade(j * 1.46, 70, 12.01, 0.51, 3.42, 0.66, slate)
      for (const i of [-1, 0, 1]) {
        for (let j = 0; j < 7; j++) facade(i * 4, 103.6 + 1.32 * j, 8.37, 2.06, 0.24, 0.38, copper)
        facade(i * 4, 113.88, 8.47, 2.82, 0.72, 0.61, stone)
        facade(i * 4, 63.96, 11.84, 3.26, 0.58, 0.69, stone)
      }
    }
  }
  group.add(clockFaces(x, h + 84, z, sun))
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
  const grain = texture('masonry')
  group.add(
    limestone(instances(new T.BoxGeometry(), blocks), grain, sun),
    limestone(instances(new T.CylinderGeometry(0.6, 1, 1, 12), turrets), grain, sun),
  )
  group.add(streetSigns([plaque]))
  return group
}
// Batch nearby blocks together. The city loads nine 512 m cells, but a
// street-level camera only needs cornices, shops and street furniture locally.
function cluster(items) {
  if (!items.length) return null
  const buckets = new Map()
  for (const item of items) {
    const a = Math.floor(item[0] / 176),
      b = Math.floor(item[2] / 176)
    const key = a + ',' + b
    if (!buckets.has(key)) buckets.set(key, { x: a * 176 + 88, z: b * 176 + 88, list: [] })
    buckets.get(key).list.push(item)
  }
  const group = new T.Group()
  for (const { x, z, list } of buckets.values()) {
    const part = instances(new T.BoxGeometry(), list)
    part.userData.nearBlock = { x, z }
    group.add(part)
  }
  return group
}
function instances(geo, items, mat = new T.MeshLambertMaterial({ flatShading: true })) {
  const field = new T.InstancedMesh(geo, mat, items.length)
  const obj = new T.Object3D()
  for (let i = 0; i < items.length; i++) {
    const [x, y, z, w, h, d, c, yaw = 0, roll = 0, pitch = 0] = items[i]
    obj.position.set(x, y, z)
    obj.rotation.set(pitch, yaw, roll, 'YXZ')
    obj.scale.set(w, h, d)
    obj.updateMatrix()
    field.setMatrixAt(i, obj.matrix)
    field.setColorAt(i, typeof c === 'string' ? color(c) : c)
  }
  field.castShadow = true
  field.receiveShadow = true
  return field
}
function streetSigns(labels) {
  const designs = new Map()
  for (const mark of labels) if (!designs.has(mark.name)) designs.set(mark.name, mark)
  const names = [...designs.keys()]
  if (!names.length) return null
  const surface = document.createElement('canvas')
  surface.width = 512
  const rows = Math.ceil(names.length / 2)
  surface.height = rows * 56
  const ctx = surface.getContext('2d')
  ctx.fillStyle = '#085748'
  ctx.fillRect(0, 0, surface.width, surface.height)
  names.forEach((name, i) => {
    const x = (i % 2) * 256,
      y = Math.floor(i / 2) * 56
    ctx.save()
    ctx.translate(x, y)
    const { finish } = designs.get(name)
    const palette = {
      civic: ['#273b3e', '#ffe6a6'],
      coffee: ['#163e35', '#f7dfaa'],
      tailor: ['#662124', '#ffe5a7'],
      hotel: ['#1c354c', '#f8dea1'],
      books: ['#734822', '#fff0cb'],
      transit: ['#1c4269', '#fcf8ee'],
    }[finish] || ['#085748', '#fffbe6']
    ctx.fillStyle = palette[0]
    ctx.fillRect(0, 0, 256, 56)
    ctx.strokeStyle = palette[1]
    ctx.lineWidth = 2
    ctx.strokeRect(3, 3, 250, 50)
    ctx.fillStyle = palette[1]
    ctx.textAlign = 'center'
    ctx.font = finish && finish !== 'transit' ? 'bold 30px Georgia, serif' : 'bold 32px sans-serif'
    ctx.fillText(name, 128, 39, 232)
    ctx.restore()
  })
  const map = new T.CanvasTexture(surface)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const pos = [],
    uv = [],
    idx = []
  for (const { x, y, z, angle, name, width = 1.91, height = 0.417, oneSided = false } of labels) {
    const a = Math.sin(angle),
      b = Math.cos(angle)
    const base = names.indexOf(name),
      tx = (base % 2) * 0.5,
      ty = 1 - Math.floor(base / 2) / rows
    for (const side of oneSided ? [1] : [-1, 1]) {
      const j = pos.length / 3
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        const w = (u - 0.5) * width,
          d = oneSided ? 0.016 : 0.104
        pos.push(x + side * (w * b + d * a), y + (v - 0.5) * height, z + side * (-w * a + d * b))
        uv.push(tx + 0.5 * u, ty + (v - 1) / rows)
      }
      idx.push(j, j + 1, j + 2, j, j + 2, j + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const m = new T.MeshBasicMaterial({ map })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if(length(mvPosition.xyz)>199.) gl_Position.z=gl_Position.w*2.;
    `,
    )
  }
  m.userData.tileMap = true
  return new T.Mesh(g, m)
}
function signalHeads(bulbs) {
  if (!bulbs.length) return null
  const unit = instances(new T.CircleGeometry(1, 12), bulbs, new T.MeshBasicMaterial())
  unit.castShadow = false
  unit.material.onBeforeCompile = (shader) => {
    shader.uniforms.signalTime = time
    shader.vertexShader =
      'uniform float signalTime;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
    #include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      float phase=mod(signalTime+(instanceColor.g>.5?0.:13.),26.);
      float state=phase<11.?2.:(phase<13.?1.:0.);
      float lens=floor(instanceColor.r*3.+.01);
      vec3 glow=state<.5?vec3(1.,.031,.006):state<1.5?vec3(1.,.49,.019):vec3(.064,.96,.37);
      vColor.rgb=abs(lens-state)<.1?glow:vec3(.014,.02,.018);
    #endif
   `,
      )
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if(length(mvPosition.xyz)>199.) gl_Position.z=gl_Position.w*2.;
    `,
    )
  }
  return unit
}

const nodeId = (a, i) => Math.round(a[i]) + ',' + Math.round(a[i + 1])
function crossingsOf(tile) {
  const crossings = new Map()
  for (const { width, name, pts: a } of tile.roads) {
    if (width < 7) continue
    for (const i of [0, a.length - 2]) {
      const id = nodeId(a, i)
      if (!crossings.has(id)) crossings.set(id, [])
      crossings
        .get(id)
        .push({ name, x: a[i], z: a[i + 1], u: a[i ? i - 2 : 2], v: a[(i ? i - 2 : 2) + 1], width })
    }
  }
  return crossings
}
function dressing(tile, lod, grade) {
  const labels = [],
    graphics = [],
    bulbs = []
  const g = new T.Group(),
    r = random((tile.x + 512) * 1373 + (tile.z + 400) * 771)
  const foliage = [],
    posts = [],
    contacts = [],
    details = []
  const contact = (x, z, w, h, angle = 0) =>
    contacts.push([x, grade(x, z) + 0.061, z, w, h, 1, '#0e1927', angle, 0, -Math.PI * 0.5])
  const green = tile.buildings.length < 200
  const crossings = lod ? new Map() : crossingsOf(tile)
  for (const group of crossings.values()) {
    if (group.length < 3 || !group.some((q) => q.width >= 10)) continue
    for (const { x, z, u, v, width, name } of group) {
      const len = Math.hypot(u - x, v - z)
      if (len < 0.5) continue
      const dx = (u - x) / len,
        dz = (v - z) / len
      const left = width * 0.5 + 0.82
      const y = grade(x + dx * 7.82 - dz * left, z + dz * 7.82 + dx * left),
        angle = Math.atan2(dx, dz)
      const add = (offset, up, w, h, d, c) =>
        details.push([x + dx * 7.82 - dz * offset, y + up, z + dz * 7.82 + dx * offset, w, h, d, c, angle])
      const pole = '#303a3c'
      contact(x + dx * 7.82 - dz * left, z + dz * 7.82 + dx * left, 1.84, 1.84)
      add(left, 2.91, 0.129, 5.87, 0.129, pole)
      add(left, 0.47, 0.33, 0.98, 0.32, pole)
      add(left, 0.16, 0.41, 0.18, 0.404, '#46515b')
      add(left, 0.99, 0.351, 0.087, 0.349, '#5d6064')
      add(left, 4.35, 0.155, 1.36, 0.155, '#a59e88')
      add(left * 0.53, 5.75, left, 0.131, 0.158, pole)
      add(left * 0.32, 5.1, 0.44, 1.34, 0.38, '#dfa42a')
      add(left * 0.32, 5.1, 0.348, 1.195, 0.404, '#151a1e')
      const north = Math.abs(dz) > 0.65
      for (let n = 0; n < 3; n++) {
        bulbs.push([
          x + dx * 8.04 - dz * left * 0.32,
          y + 5.46 - n * 0.36,
          z + dz * 8.04 + dx * left * 0.32,
          0.113,
          0.113,
          1,
          new T.Color(n / 3, north ? 1 : 0, 1),
          angle,
        ])
        add(left * 0.32, 5.605 - n * 0.36, 0.252, 0.047, 0.65, '#182527')
      }
      const cross = group.find((q) => q.name && q.name !== name)
      if (cross)
        labels.push({
          x: x + dx * 7.82 - dz * left,
          y: y + 3.7,
          z: z + dz * 7.82 + dx * left,
          angle,
          name: cross.name.toUpperCase(),
        })
      add(left, 3.7, 1.84, 0.356, 0.075, '#126653')
      add(left, 3.9, 1.89, 0.027, 0.091, '#dedbcb')
      add(left, 3.49, 1.89, 0.027, 0.091, '#dedbcb')
      if (width > 10) {
        add(left, 1.95, 0.49, 0.72, 0.38, pole)
        add(left, 2.22, 0.46, 0.055, 0.63, '#222c31')
        graphics.push({
          x: x + dx * 8.026 - dz * left,
          y: y + 1.95,
          z: z + dz * 8.026 + dx * left,
          angle,
          offset: north ? 0 : 13,
        })
        if (Math.hypot(x, z) < 1100 && /^(?:[NS] )?(?:MARKET|BROAD) ST/.test(name)) {
          const reach = left + 0.59
          add(left, 5.92, 0.124, 0.86, 0.124, pole)
          for (const up of [4.21, 6.17]) add(reach, up, 1.22, 0.063, 0.071, '#896941')
          graphics.push({
            x: x + dx * 7.82 - dz * reach,
            y: y + 5.19,
            z: z + dz * 7.82 + dx * reach,
            angle,
            offset: -1,
          })
        }
      }
    }
  }
  function tree(x, z) {
    const height = 6.8 + r() * 4.6
    foliage.push([
      x,
      grade(x, z),
      z,
      height,
      r() * 3.14,
      r() > 0.83 ? '#ffc961' : r() > 0.42 ? '#c9e492' : '#a1c8a0',
    ])
  }
  if (lod < 2) {
    for (const { width, pts: a } of tile.roads) {
      for (let i = 2; i < a.length; i += 2) {
        const dx = a[i] - a[i - 2],
          dz = a[i + 1] - a[i - 1],
          len = Math.hypot(dx, dz)
        if (len < 13 || width < 6) continue
        for (let k = 14; k < len - 10; k += green ? 22 : 21) {
          const off = (width * 0.5 + 0.84) * (r() > 0.5 ? 1 : -1)
          const x = a[i - 2] + (dx * k) / len + (off * dz) / len,
            z = a[i - 1] + (dz * k) / len - (off * dx) / len
          if (
            tile.buildings.some(
              (b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && contained(x, z, b.polygon),
            )
          )
            continue
          if (r() > 0.36) {
            tree(x, z)
            if (!lod) contact(x, z, 2.1, 4.26, Math.atan2(dx, dz))
          } else if (!lod) {
            const y = grade(x, z)
            contact(x, z, 1.76, 1.76)
            posts.push([x, y + 0.49, z, 0.24, 0.96, 0.24, '#243035'])
            posts.push([x, y + 5, z, 0.22, 0.24, 0.22, '#29323f'])
            posts.push([x, y + 5.72, z, 0.18, 0.19, 0.18, '#304040'])
            posts.push([x, y + 2.64, z, 0.096, 5.38, 0.096, '#253e46'])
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
      for (let i = 0; i < (lod ? 32 : tile.buildings.length < 90 ? 183 : 79); i++) {
        const x = tile.ox + r() * SIZE,
          z = tile.oz + r() * SIZE
        if (
          (roadPoint({ x, z }, [tile])?.range ?? 100) > 13 &&
          !tile.water.some((q) => contained(x, z, q)) &&
          !tile.buildings.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
        ) {
          tree(x, z)
          if (!lod && tile.buildings.length < 90) {
            for (const [dx, dz] of [
              [4.3, 3.1],
              [-3.65, 4.46],
            ])
              if (!solidAt([tile], x + dx, z + dz) && !tile.water.some((q) => contained(x + dx, z + dz, q)))
                tree(x + dx, z + dz)
          }
        }
      }
  }
  if (!lod && tile.x === 0 && tile.z === 0) plaza(details, posts, foliage, labels, grade)
  if (labels.length) g.add(streetSigns(labels))
  if (graphics.length) g.add(signalGraphics(graphics, time))
  if (contacts.length) {
    const shadows = instances(new T.PlaneGeometry(), contacts, occlusion)
    shadows.castShadow = shadows.receiveShadow = false
    shadows.layers.set(1)
    g.add(shadows)
  }
  if (bulbs.length) g.add(signalHeads(bulbs))
  if (posts.length) g.add(instances(new T.CylinderGeometry(0.76, 1, 1, 6), posts))
  if (details.length) g.add(cluster(details))
  if (foliage.length) g.add(trees(foliage))
  return g
}
const disposePiece = (group) => {
  group.removeFromParent()
  group.traverse((m) => {
    if (m.material?.userData?.tileMap) m.material.map.dispose()
    if (m.geometry) m.geometry.dispose()
    if (m.isInstancedMesh) m.dispose()
    if (m.material && !m.material.userData?.persistent) m.material.dispose()
  })
}

export class Philly {
  constructor(art) {
    this.surface = architecture(art)
    for (const mat of [flat, rooftop, stripe, asphalt, this.surface]) mat.userData.persistent = true
    this.group = new T.Group()
    this.horizon = new T.Mesh(new T.PlaneGeometry(2200, 2200), new T.MeshBasicMaterial({ color: 0xabccdc }))
    this.horizon.rotation.x = -Math.PI / 2
    this.group.add(this.horizon)
    this.live = new Map()
    this.details = []
    this.pedestrians = new Map()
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
    const target = new Map(tiles.map((q) => [q.id, q]))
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
      // Features belong to a source cell, but their endpoints can cross its
      // boundary. Use the actual ground under each vertex, just as the car does.
      const grade = (x, z) => {
        const a = Math.floor(x / SIZE),
          b = Math.floor(z / SIZE)
        const sample = a === tile.x && b === tile.z ? tile : target.get(cellId(a, b))
        return elevation(sample?.elev.length ? sample : tile, x, z)
      }
      const meshes = [
        ...groundSheet(tile, lod, grade),
        ...houses(tile, this.surface, lod, grade),
        landmarks(tile),
        dressing(tile, lod, grade),
      ]
      for (const m of meshes) if (m) group.add(m)
      this.group.add(group)
      this.live.set(tile.id, { tile, group, lod })
    }
    s.mapError = false
    s.tiles = tiles
    this.details = []
    this.group.traverse((obj) => {
      if (obj.userData.nearBlock) this.details.push(obj)
    })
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
    // Start the Market Street drive in the westbound through lane. Keep the
    // road sample on its actual centerline for steering and route planning.
    if (s.startDriving && destination === s.destination && at.name === 'MARKET ST' && at.width >= 12) {
      const x = at.x + (Math.cos(at.yaw) * at.width) / 8
      const z = at.z + (Math.sin(at.yaw) * at.width) / 8
      if (!solidAt(s.tiles, x, z)) Object.assign(s.p, { x, z })
    }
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
    s.lastSafe = { x: s.p.x, z: s.p.z, yaw: at.yaw }
    const auto = {
      x: at.x + Math.sin(at.yaw) * 8 + Math.cos(at.yaw) * 2.2,
      z: at.z - Math.cos(at.yaw) * 8 + Math.sin(at.yaw) * 2.2,
      yaw: at.yaw,
    }
    const curb = roadPoint(auto, s.tiles, true)
    if (curb && Math.cos(curb.yaw - at.yaw) > 0.75 && curb.range < 6) {
      const offset = curb.width * 0.5 - 1.41
      auto.x = curb.x + Math.cos(curb.yaw) * offset
      auto.z = curb.z + Math.sin(curb.yaw) * offset
      auto.yaw = curb.yaw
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
    for (const part of this.details) {
      const { x, z } = part.userData.nearBlock
      part.visible = (x - s.p.x) ** 2 + (z - s.p.z) ** 2 < (s.flying ? 485 : 334) ** 2
    }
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
    this.details = []
    for (const person of this.pedestrians.values()) {
      person.root.removeFromParent()
      person.dispose()
    }
    this.pedestrians.clear()
    this.surface.dispose()
    this.horizon.geometry.dispose()
    this.horizon.material.dispose()
  }
}

// Link continuous streets once per tile set, so a passing car traverses
// several blocks rather than teleporting back at each painted crossing.
function corridors(tiles) {
  const ends = new Map(),
    roads = [],
    used = new Set(),
    paths = []
  for (const tile of tiles)
    for (const { name, pts, width } of tile.roads) {
      if (width < 7 || pts.length < 4) continue
      const line = { width, name: name.replace(/^[NSEW] /, ''), pts }
      roads.push(line)
      for (const i of [0, pts.length - 2]) {
        const key = nodeId(pts, i)
        if (!ends.has(key)) ends.set(key, [])
        ends.get(key).push({ line, sign: i === 0 ? 1 : -1 })
      }
    }
  for (const first of roads) {
    if (used.has(first)) continue
    used.add(first)
    const chain = Array.from(first.pts)
    for (let side = 0; side < 2; side++) {
      for (let count = 0; count < 12; count++) {
        const j = chain.length - 2
        const dx = chain[j] - chain[j - 2],
          dz = chain[j + 1] - chain[j - 1]
        const next = ends.get(nodeId(chain, j)).find(({ line, sign }) => {
          if (used.has(line) || line.name !== first.name || Math.abs(first.width - line.width) > 2)
            return false
          const c = line.pts,
            i = sign === 1 ? 0 : c.length - 2
          const u = c[i + 2 * sign] - c[i],
            v = c[i + 1 + 2 * sign] - c[i + 1]
          return dx * u + dz * v > 0.86 * Math.hypot(dx, dz) * Math.hypot(u, v)
        })
        if (!next) break
        const { line, sign } = next
        used.add(line)
        const c = line.pts
        for (let k = sign === 1 ? 2 : c.length - 4; k >= 0 && k < c.length; k += sign * 2)
          chain.push(c[k], c[k + 1])
      }
      // Reverse the points without exchanging x and z.
      for (let i = 0, j = chain.length - 2; i < j; i += 2, j -= 2) {
        const x = chain[i],
          z = chain[i + 1]
        chain[i] = chain[j]
        chain[i + 1] = chain[j + 1]
        chain[j] = x
        chain[j + 1] = z
      }
    }
    const points = []
    let length = 0
    for (let i = 0; i < chain.length; i += 2) {
      if (i) length += Math.hypot(chain[i] - chain[i - 2], chain[i + 1] - chain[i - 1])
      points.push({ x: chain[i], z: chain[i + 1], at: length })
    }
    if (length < 38) continue
    const seed = Math.abs(Math.floor(chain[0] * 41 + chain[1] * 19)) % 997
    paths.push({ points, width: first.width, length, seed })
  }
  return paths
}

export function streetLife(world, s, dt) {
  const { p, t } = s
  const crowd = world.philly.pedestrians
  for (const person of crowd.values()) person.root.visible = false
  if (s.flying && p.alt > 95) return
  if (s.lifeTiles !== s.tiles) {
    s.lifeTiles = s.tiles
    s.corridors = corridors(s.tiles)
    s.lifeAt = null
  }
  if (!s.lifeAt || dist(p, s.lifeAt) > 58) {
    s.lifeAt = { x: p.x, z: p.z }
    s.lifeRoutes = []
    for (const route of s.corridors) {
      let best = Infinity
      for (const point of route.points) best = Math.min(best, dist(point, p))
      if (best < 205) s.lifeRoutes.push({ ...route, best })
    }
    s.lifeRoutes.sort((a, b) => a.best - b.best)
    s.lifeRoutes.length = Math.min(world.small ? 9 : 16, s.lifeRoutes.length)
  }
  let walkers = 0,
    cars = 0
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
    if (!s.run && cars < (world.small ? 3 : 6)) {
      const spacing = Math.min(length, 109 + (seed % 49))
      const speed = 5.7 + (seed % 6)
      for (let at = (seed * 7.3 + t * speed) % spacing; at < length; at += spacing) {
        const v = sample(at, side, width >= 12 ? width * 0.375 : width * 0.24)
        const d = dist(v, p)
        if (d > (world.small ? 87 : 136) || solidAt(s.tiles, v.x, v.z)) continue
        // Allow passing in the adjacent lane without removing the oncoming car.
        const lateral = Math.abs((p.x - v.x) * Math.cos(v.yaw) + (p.z - v.z) * Math.sin(v.yaw))
        if (d < 5.4 && lateral < 2.8) continue
        v.id = seed + Math.floor((at - t * speed - seed * 7.3) / spacing + 0.5)
        v.speed = speed
        world.vehicle(
          v,
          [0x9eaeb2, 0x153647, 0x2d6577, 0x902e35, 0xd8ba82, 0xf1d7aa][Math.abs(v.id) % 6],
          10,
          world.philly.ground(v) + 0.09,
        )
        if (++cars >= (world.small ? 3 : 6)) break
      }
    }
    if (s.flying || walkers >= (world.small ? 2 : 4)) continue
    const spacing = Math.min(length, 74 + (seed % 22))
    let w
    for (let at = (seed * 0.39 + t * 1.14) % spacing; at < length; at += spacing) {
      const q = sample(at, -side, width * 0.5 + 1.12)
      if (dist(q, p) < 58 && !solidAt(s.tiles, q.x, q.z)) {
        w = q
        break
      }
    }
    if (!w) continue
    const id = seed % 5
    if (!crowd.has(id)) {
      const person = makeNeighbor(id)
      crowd.set(id, person)
      world.philly.group.add(person.root)
    }
    const person = crowd.get(id)
    if (person.root.visible) continue
    person.root.visible = true
    person.root.position.set(w.x, world.philly.ground(w) + 0.091, w.z)
    person.root.rotation.y = Math.PI - w.yaw
    person.animate(dt, { time: t, moving: true })
    walkers++
  }
}
