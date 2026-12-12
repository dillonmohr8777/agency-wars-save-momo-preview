import * as T from '../vendor/three.js'
import { Batch } from './under-depot.js'
import { random } from './city.js'

// One instanced character rig per stand. The mesh carries shoulder pivots and
// fabric/skin/hair masks, while each seat has its own cheering rhythm.
export function audience(show, clock, roar) {
  const b = new Batch(),
    parts = []
  const head = new T.SphereGeometry(1, 7, 5),
    limb = new T.CylinderGeometry(1, 0.86, 1, 5)
  const coat = new T.CylinderGeometry(1, 0.75, 1, 8),
    fist = new T.SphereGeometry(1, 5, 3),
    eye = new T.PlaneGeometry()
  let arm = 0
  function piece(g, role, x, y, z, w, h, d, c, rz = 0, rx = 0) {
    b.put(g, x, y, z, w, h, d, c, rx, 0, rz)
    for (let k = 0; k < g.attributes.position.count; k++) parts.push(role, arm)
  }
  for (const side of [-1, 1]) {
    piece(limb, 0, 0.112 * side, 0.44, 0, 0.092, 0.9, 0.122, 0x142339, 0.042 * side)
    piece(fist, 0, 0.137 * side, 0.044, 0.048, 0.1, 0.066, 0.168, 0xdfddd4)
    piece(eye, 0, 0.048 * side, 1.708, 0.186, 0.029, 0.026, 0.02, 0x0c1524)
  }
  piece(coat, 1, 0, 1.127, 0, 0.28, 0.67, 0.173, 0xffffff)
  piece(limb, 2, 0, 1.49, 0, 0.084, 0.125, 0.078, 0xe5c7ad)
  piece(head, 2, 0, 1.69, 0.023, 0.146, 0.202, 0.169, 0xffe9c5)
  piece(head, 3, 0, 1.776, -0.018, 0.161, 0.158, 0.18, 0x886451, 0, -0.23)
  piece(limb, 0, 0, 1.444, 0, 0.135, 0.055, 0.122, 0x132234)
  piece(eye, 0, 0, 1.625, 0.182, 0.052, 0.014, 0.02, 0x44211a)
  piece(eye, 0, 0, 1.275, 0.173, 0.088, 0.059, 0.02, show.lamp)
  for (const d of [-1, 1]) {
    arm = d
    piece(limb, 1, d * 0.309, 1.49, 0, 0.096, 0.302, 0.124, 0xffffff, -d * 0.79)
    piece(limb, 2, d * 0.428, 1.673, 0.043, 0.071, 0.258, 0.07, 0xffe6c0, -d * 0.29, 0.27)
    piece(limb, 2, d * 0.429, 1.885, 0.139, 0.068, 0.29, 0.068, 0xffe9c5, d * 0.25, 0.47)
    piece(fist, 2, d * 0.394, 2.013, 0.196, 0.088, 0.111, 0.094, 0xffeccb, d * 0.2)
  }
  head.dispose()
  limb.dispose()
  coat.dispose()
  fist.dispose()
  eye.dispose()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(b.coord[0], 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(b.rgb[0], 3))
  geometry.setAttribute('role', new T.Float32BufferAttribute(parts, 2))
  geometry.setIndex(b.idx[0])
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (s) => {
    s.uniforms.crowdClock = clock
    s.uniforms.roar = roar
    s.vertexShader =
      'attribute vec2 role; uniform float crowdClock, roar;\n' +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          `
        #include <color_vertex>
        vec2 seat=instanceMatrix[3].xz;
        float seed=fract(sin(dot(seat,vec2(52.4,40.71)))*7237.94);
        float skin=fract(397.3*seed);
        if(role.x<.5) vColor.rgb=color;
        if(role.x>1.5) vColor.rgb=color*mix(vec3(.23,.114,.079),vec3(.88,.77,.78),skin);
        if(role.x>2.5) vColor.rgb=color*(.08+.65*step(.75,skin));
        vColor.rgb *= mix(.44,.91,smoothstep(0.,1.73,position.y));
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float phase=crowdClock*(2.42+seed*2.)+seed*47.;
        float cheer=.5+.5*sin(phase);
        float wave=.5+.5*sin(phase*.21+seat.x*.48);
        float jump=pow(cheer,3.)*(.02+.21*wave+.22*roar);
        if(abs(role.y)>.5){
          vec2 pivot=vec2(role.y*.207,1.388);
          float resting=step(.52,fract(seed*1.47+role.y*.083));
          float a=role.y*(.04+.20*cos(phase+role.y)+(.18+wave*.22+1.97*resting)*(1.-roar*.66));
          vec2 arm=transformed.xy-pivot;
          transformed.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*arm+pivot;
          transformed.z+=.075*(wave+roar);
        }
        if(role.x>2.5) {
           transformed.y+=smoothstep(1.76,1.90,position.y)*.08*step(.68,seed);
           transformed.y-=.30*(1.-smoothstep(1.67,1.78,position.y))*step(seed,.31);
        }
        transformed.x+=sin(phase*.55)*.068*position.y;
        transformed.y+=jump;
      `,
        )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      outgoingLight=outgoingLight*vec3(.36,.42,.57)+vec3(.017,.023,.045)+rim*vec3(.035,.058,.079);
      #include <opaque_fragment>
    `,
    )
  }
  const clothes = [
    show.main,
    show.main,
    show.secondary,
    0x477575,
    0xe9af50,
    0x213c55,
    0xeee3cb,
    0x273441,
    0x974128,
  ]
  return function populate(parent, side, small) {
    const rng = random(9691 + side)
    const rows = small ? 2 : 3
    const col = small ? 23 : 29
    const crowd = new T.InstancedMesh(geometry, material, rows * col)
    const transform = new T.Object3D()
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < col; i++) {
        const idx = row * col + i
        transform.position.set(
          ((i - (col - 1) * 0.5) * 21.6) / col + 0.1 * rng() + 0.22 * (row % 2),
          -0.78 + row * 0.51,
          -12.74 - row * 1.19 + 0.19 * rng(),
        )
        transform.rotation.y = -transform.position.x * 0.045 + (rng() - 0.5) * 0.66
        const scale = 0.89 + rng() * 0.18
        transform.scale.set(scale * (0.86 + rng() * 0.29), scale, scale)
        transform.updateMatrix()
        crowd.setMatrixAt(idx, transform.matrix)
        crowd.setColorAt(idx, new T.Color(clothes[Math.floor(rng() * clothes.length)]))
      }
    parent.add(crowd)
  }
}
