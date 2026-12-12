import * as T from '../vendor/three.js'

// The imported cars are a single painted scan, wheels and all. Profiles are
// in model metres. Keep the cabin, lights and bare metal out of the respray.
const profiles = {
  // Window sill, header, pillar | bottom and top Z extents | original linear albedo, track half-width, rim size.
  clubsport: [
    [0.865, 1.165, -0.45],
    [-0.85, 0.78],
    [-0.47, 0.08],
    [0.085, 0.798, 0.72],
  ],
  muscle: [
    [0.99, 1.315, -0.65],
    [-0.97, 0.62],
    [-0.63, 0.02],
    [0.266, 0.828, 0.69],
  ],
  utility: [
    [1.255, 1.675, -0.03],
    [-1.965, 0.92],
    [-1.775, 0.34],
    [0.623, 0.811, 0.65],
  ],
  pickup: [
    [1.425, 1.844, 0.235],
    [-0.47, 1.24],
    [-0.42, 0.74],
    [0.071, 0.896, 0.56],
  ],
  sedan: [
    [0.988, 1.34, -0.16],
    [-1.234, 0.816],
    [-0.83, 0.22],
    [0.034, 0.785, 0.7],
  ],
  van: [
    [1.35, 1.915, 2],
    [0.8, 1.75],
    [0.74, 1.09],
    [0.73, 0.777, 0.595],
  ],
}

export function chassis(model, info) {
  if (!info.wheels) return info
  // The source coupe's recorded axles lead its actual tyres by ten centimetres.
  const wheels = model === 'clubsport' ? [1.267, -1.448] : info.wheels
  return { ...info, wheels, track: profiles[model][3][1] }
}

export function coachwork(m, model, meta, detail) {
  const [glass, sill, roof, coating] = profiles[model]
  const paint = new T.Color()
  const motion = { value: 0 }
  const wheels = new T.Vector3(...meta.wheels, meta.radius)
  const profile = new T.Vector3(coating[0], meta.length, model === 'muscle' ? 1 : model === 'sedan' ? 2 : 0)
  const kind = model === 'van' ? 2 : model === 'utility' ? 1 : model === 'pickup' ? 3 : 0
  m.normalScale.setScalar(0.36)
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      paint: { value: paint },
      glass: { value: new T.Vector3(...glass) },
      sill: { value: new T.Vector2(...sill) },
      roof: { value: new T.Vector2(...roof) },
      profile: { value: profile },
      wheels: { value: wheels },
      coach: { value: kind },
      motion,
    })
    shader.vertexShader =
      'varying vec3 body;uniform vec3 wheels;uniform float motion;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        body=position;
        ${
          detail
            ? ''
            : `
        // Distant traffic keeps its existing one-mesh rolling assemblies.
        vec2 q=position.yz-vec2(wheels.z,position.z>0.?wheels.x:wheels.y);
        float rim=step(.56,abs(position.x))*(1.-smoothstep(.68,.90,length(q)/wheels.z));
        float r=motion;
        transformed.yz+=rim*(mat2(cos(r),sin(r),-sin(r),cos(r))*q-q);`
        }
      `,
      )
    shader.fragmentShader =
      `
      varying vec3 body;
      uniform vec3 glass,profile,paint,wheels;
      uniform vec2 sill,roof;
      uniform float coach;
    ` +
      shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `
      #include <metalnessmap_fragment>
      float x=abs(body.x), y=body.y, z=body.z;
      float tyre=length(vec2(y-wheels.z,z-(z>0.?wheels.x:wheels.y)))/wheels.z;
      float arch=(1.-smoothstep(1.08,1.20,tyre))*smoothstep(.43,.62,x);
      if(coach!=2.){
        float v=clamp((y-glass.x)/(glass.y-glass.x),0.,1.);
        vec2 trim=mix(sill,roof,v);
        float strip=min(y-glass.x,glass.y-y);
        // Window frames are defined by the belt line and both roof pillars.
        float pane=min(min(z-trim.x,trim.y-z),x-.52);
        pane=min(pane,abs(z-glass.z)-.022);
        if(coach==1.) pane=min(pane,abs(z+1.12-.20*v)-.097);
        float width=mix(.744,.58,v)+(coach>0.?.065:0.);
        float rearEdge=coach==3.?-.71:coach==1.?-2.37:-1.54;
        float frontEdge=coach==3.?1.47:coach==1.?1.30:1.02;
        float windscreen=min(width-x,max(min(z-trim.y-.135,frontEdge-z),min(trim.x-z-.10,z-rearEdge)));
        float inset=min(strip,max(pane,windscreen));
        float glazing=smoothstep(-.012,.004,inset);
        float frame=1.-smoothstep(.008,.022,abs(inset));
        float mid=diffuseColor.g/profile.x;
        // Keep factory grilles, bumpers and lamps. Each silhouette is measured
        // in metres, so a dark paint colour never changes the material mask.
        float nose=smoothstep(profile.y*.38,profile.y*.43,z);
        float cut;
        if (coach==3.) cut=1.29;
        else if (coach==1.) cut=1.073;
        else if (profile.z==1.) cut=.786;
        else if (profile.z==2.) cut=.775;
        else cut=.442;
        float grille = 1.-smoothstep(cut-.014,cut+.014,y);
        if (coach!=3. && !(coach==0. && profile.z==0.)) {
          float below=coach==1.?.72:profile.z==1.?.608:x<.48?.472:.62;
          grille*=smoothstep(below-.013,below+.013,y)+(1.-smoothstep(below-.197,below-.148,y));
        }
        if (profile.z==2. && y<.4) grille=1.;
        grille*=1.-smoothstep(.8,.91,x);
        float lacquer=1.-max(arch,grille*nose);
        float low=coach==3.?.8:coach==1.?.53:.32;
        lacquer*=smoothstep(low-.085,low-.035,y);
        float shading=clamp(.64+.31*mid,.45,1.08);
        vec3 base=mix(diffuseColor.rgb,paint*shading,lacquer);
        float sillLine=1.-smoothstep(.004,.013,abs(y-glass.x+.045));
        sillLine*=step(.68,x)*step(sill.x,z)*step(z,sill.y);
        base=mix(base,vec3(.06,.09,.12),sillLine*.76);
        if (coach==3. && z<-.72 && y>1.35) base=mix(base,vec3(.03,.04,.05),.78);
        if (coach>0. && tyre<1.45 && x<.77) base*=.12;
        if (y<low-.04) base=vec3(.016,.023,.031)+.19*base;
        base=mix(base,vec3(.007,.017,.03),glazing);
        diffuseColor.rgb=mix(base,vec3(.009,.012,.016),frame);
        roughnessFactor=mix(roughnessFactor,.337, lacquer);
        roughnessFactor=mix(roughnessFactor,.145,glazing);
        metalnessFactor=mix(metalnessFactor,.43,lacquer);
        metalnessFactor=mix(metalnessFactor,.58,glazing);
      } else if (z<.45 && y>1.49 && y<1.665 && (x>.72 || z< -2.45)) {
        float rail = smoothstep(1.49,1.50,y)*(1.-smoothstep(1.655,1.665,y));
        vec3 ink = y<1.536 ? vec3(.77,.29,.032) : vec3(.012,.062,.12);
        diffuseColor.rgb=mix(diffuseColor.rgb,ink,rail*.94);
      }
    `,
      )
  }
  m.customProgramCacheKey = () => (detail ? 'coachwork' : 'traffic')
  return { paint, motion }
}

// Cut the welded wheels out once per vehicle type. Sharing the original vertex
// attributes avoids duplicating the heavy textured body in the garage and city.
const shells = new WeakMap()
export function wheelWells(geometry, meta) {
  if (shells.has(geometry)) return shells.get(geometry)
  const { position } = geometry.attributes
  const indices = geometry.index.array,
    kept = []
  const { wheels, radius } = meta
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3
    const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3
    const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3
    if (
      Math.abs(x) > 0.48 &&
      Math.hypot(y - radius, z - wheels[z > 0 ? 0 : 1]) < radius * (radius > 0.4 ? 1.09 : 1.027)
    )
      continue
    kept.push(a, b, c)
  }
  const shell = new T.BufferGeometry()
  for (const [key, attr] of Object.entries(geometry.attributes)) shell.setAttribute(key, attr)
  shell.setIndex(kept)
  shells.set(geometry, shell)
  return shell
}

// One draw per corner. All components are in wheel-local coordinates, with
// the hub at the origin and the outer face along the positive Z axis.
const rims = new Map()
function wheelMesh(model, radius) {
  if (rims.has(model)) return rims.get(model)
  const pieces = []
  const add = (geo, color) => {
    geo.deleteAttribute('uv')
    const c = new T.Color(color)
    const tint = new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, c.r, c.g, c.b)
    geo.setAttribute('color', tint)
    pieces.push(geo)
  }
  const disc = (r, d, z, col, n = 44) =>
    add(new T.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2).translate(0, 0, z), col)
  const ring = (r, d, z, col) => add(new T.TorusGeometry(r, d, 6, 44).translate(0, 0, z), col)
  const rubber = 0x181c21,
    graphite = 0x343c46,
    alloy = 0xa9b1bc
  const wide = model === 'pickup' || model === 'utility'
  const r = profiles[model][3][2] * radius,
    w = wide ? 0.138 : 0.124
  for (let i = -1; i <= 1; i++) disc(radius, w * 0.52, w * 0.55 * i, rubber)
  disc(radius - 0.009, 1.72 * w, 0, 0x0d1016)
  for (const side of [-1, 1]) ring(radius - 0.032, 0.032, (w - 0.024) * side, rubber)
  disc(radius - 0.025, 2 * w, 0, rubber)
  ring(radius - 0.052, 0.004, w, 0x272c31)
  ring(r + 0.01, 0.006, w, 0x0f1316)
  disc(r, 0.012, w, 0x0a0d12)
  ring(r - 0.008, 0.011, w + 0.009, alloy)
  disc(r * 0.79, 0.006, w + 0.008, 0x45474c)
  disc(r * 0.55, 0.006, w + 0.012, graphite)
  const spokes = model === 'sedan' ? 12 : model === 'muscle' ? 6 : wide ? 7 : 5
  for (let i = 0; i < spokes; i++) {
    const angle = (i * Math.PI * 2) / spokes
    for (const k of spokes === 5 ? [-1, 1] : [0]) {
      const width = wide || spokes === 6 ? 0.047 : 0.023
      const arm = new T.BoxGeometry(width, r * 0.86, 0.017)
      arm
        .rotateY(-0.19)
        .rotateZ(-k * 0.132)
        .translate(k * 0.031, r * 0.54, w + 0.021)
        .rotateZ(angle)
      add(arm, i % 2 || spokes !== 12 ? alloy : 0x737e8a)
    }
    const lug = new T.CylinderGeometry(0.007, 0.007, 0.012, 6).rotateX(Math.PI / 2)
    add(lug.translate(0, 0.045, w + 0.038).rotateZ(angle), 0xb3bdc6)
  }
  disc(0.061, 0.03, w + 0.023, graphite, 24)
  disc(0.029, 0.005, w + 0.042, 0xda792e, 24)
  const wheel = T.mergeGeometries(pieces)
  rims.set(model, wheel)
  return wheel
}

export function attachWheels(grade, model, meta, env, axles, moving) {
  const { wheels, radius, track } = meta
  const mat = new T.MeshStandardMaterial({ vertexColors: true, envMap: env, envMapIntensity: 1.36 })
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `
      float alloy = smoothstep(.022,.086,diffuseColor.g);
      float metalnessFactor = mix(.025,.82,alloy);
      roughnessFactor = mix(.68,.238,alloy);`,
    )
  }
  const profile = wheelMesh(model, radius)
  for (const side of [-1, 1]) {
    for (const z of wheels) {
      const steer = new T.Group()
      steer.position.set(side * track, radius, z)
      const spin = new T.Group()
      const tyre = new T.Mesh(profile, mat)
      tyre.castShadow = tyre.receiveShadow = true
      tyre.rotation.y = (side * Math.PI) / 2
      grade.add(steer)
      steer.add(spin)
      spin.add(tyre)
      if (z > 0) axles.push(steer)
      moving.push(spin)
    }
  }
}
