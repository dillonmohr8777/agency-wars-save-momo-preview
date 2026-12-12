import * as T from '../vendor/three.js'

// Detached spray remains at the road contact point when the car turns.
// The same 32 slots serve a dry skid and wet-weather driving.
export function tyreSpray(root, track, rear) {
  const count = 32
  const positions = new T.Float32BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const motes = new T.Float32BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', positions)
  geo.setAttribute('mist', motes)
  const clock = { value: 0 }
  const pixels = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { clock, pixels },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float clock,pixels;
      attribute vec3 mist;
      varying float alpha;
      varying float turb;
      void main(){
        float age=max(0.,clock-mist.x);
        float t=min(age*1.94,1.);
        turb=mist.z+age*6.;
        vec3 point=position+vec3(sin(mist.z)*.32,.5+.2*cos(mist.z),cos(mist.z)*.32)*age;
        vec4 eye=viewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=min(164.,pixels*projectionMatrix[1][1]*(.21+.54*t)/max(1.,-eye.z));
        alpha=mist.y*(1.-t)*(1.-t)*smoothstep(.4,1.7,-eye.z);
      }`,
    fragmentShader: `
      varying float alpha;
      varying float turb;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float k=length(q)+.075*sin(7.*q.x+turb)*cos(6.*q.y-turb);
        gl_FragColor=vec4(vec3(.53,.59,.65),alpha*(1.-smoothstep(.04,.95,k)));
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geo, mat)
  points.name = 'Tyre spray'
  points.frustumCulled = false
  points.visible = false
  root.add(points)
  let index = 0,
    pending = 0,
    expiry = 0
  const contact = new T.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  return (dt, p, wet, braking, grade) => {
    if (reduced) return
    clock.value += dt
    const speed = Math.abs(p.speed || 0)
    const amount = p.drift
      ? 0.65
      : braking && speed > 11
        ? 0.39
        : wet && speed > 6
          ? Math.min(0.34, speed * 0.013)
          : 0
    if (amount > 0) {
      pending += dt * Math.min(28, 12 + speed * 0.74)
      if (pending >= 1) {
        pending %= 1
        for (const side of [-1, 1]) {
          contact.set(side * track, 0.114, rear)
          contact.applyEuler(grade.rotation).applyEuler(root.rotation).add(root.position)
          positions.setXYZ(index, contact.x, contact.y, contact.z)
          motes.setXYZ(index, clock.value, amount, index * 2.77)
          index = (index + 1) % count
        }
        positions.needsUpdate = motes.needsUpdate = true
        expiry = clock.value + 0.52
      }
    }
    points.visible = clock.value < expiry
    if (points.visible) pixels.value = innerHeight * Math.min(devicePixelRatio, 1.75) * 0.5
  }
}
