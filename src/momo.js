// Momo • built at one game metre with articulated boots, fins, signal and display.
// Batches are shared across the cast. Every actor owns its pose and lighting.
import * as T from '../vendor/three.js'

const navy = 0x102446, blue = 0x087eda, light = 0x1dbafa, ivory = 0xfff6db
const orange = 0xff7123, honey = 0xffbd35, mint = 0x57ffff, black = 0x071527
const cache = new Map()
function node(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  g.name = name
  parent.add(g)
  return g
}
function bevel(w,h,d,r) {
  const g = new T.BoxGeometry(w,h,d,8,8,8)
  const {position:v,normal:n} = g.attributes
  const limit = new T.Vector3(w/2-r,h/2-r,d/2-r), min=limit.clone().negate()
  const point = new T.Vector3(), center = new T.Vector3()
  for(let i=0;i<v.count;i++){
    point.fromBufferAttribute(v,i)
    center.copy(point).clamp(min,limit)
    point.sub(center)
    if(point.lengthSq()<1e-12)continue
    point.normalize()
    n.setXYZ(i,point.x,point.y,point.z)
    point.multiplyScalar(r).add(center)
    v.setXYZ(i,point.x,point.y,point.z)
  }
  return g
}
// Convex, rounded face panels. These follow the head instead of billboarding.
function lens(w,h,bow) {
  const v=[], ix=[]
  const signed=x=>Math.sign(x)*Math.pow(Math.abs(x),.73)
  for(let j=0;j<=12;j++) for(let i=0;i<56;i++){
    const t=i*Math.PI/28, r=(j+.001)/12.001
    const x=r*signed(Math.cos(t)),y=r*signed(Math.sin(t))
    v.push(x*w/2,y*h/2,bow*(1-.84*x*x-.72*y*y))
    if(j>0){
      const a=(j-1)*56+i,b=(j-1)*56+(i+1)%56
      ix.push(a,a+56,b+56,a,b+56,b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setIndex(ix);g.computeVertexNormals()
  return g
}
function batch(group,label,paint,material) {
  if(!cache.has(label)){
    const parts=[]
    const shape=(g,x,y,z,c,rx=0,ry=0,rz=0)=>{
      g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
      const f=g.index?g.toNonIndexed():g
      const p=f.attributes.position, palette=Array.isArray(c)?c:[c,c]
      const low=new T.Color(palette[0]), high=new T.Color(palette[1])
      f.computeBoundingBox()
      const {min,max}=f.boundingBox, a=[], temp=new T.Color()
      for(let i=0;i<p.count;i++){
        const factor=(p.getY(i)-min.y)/Math.max(.0001,max.y-min.y)
        temp.copy(low).lerp(high,factor)
        a.push(temp.r,temp.g,temp.b)
      }
      f.deleteAttribute('uv')
      f.setAttribute('color',new T.Float32BufferAttribute(a,3))
      parts.push(f)
      if(f!==g)g.dispose()
    }
    const orb=(x,y,z,w,h,d,c,angle=0)=>shape(new T.SphereGeometry(1,22,14).scale(w,h,d),x,y,z,c,0,0,angle)
    const box=(x,y,z,w,h,d,r,c,angle=0)=>shape(bevel(w,h,d,r),x,y,z,c,0,0,angle)
    const disc=(x,y,z,r,t,c,axis='z')=>shape(new T.CylinderGeometry(r,r,t,30),x,y,z,c,axis==='z'?Math.PI/2:0,0,axis==='x'?Math.PI/2:0)
    const plate=(z,w,h,d,c,y=0)=>shape(lens(w,h,d),0,y,z,c)
    paint({shape,orb,box,disc,plate})
    const result=T.mergeGeometries(parts)
    parts.forEach(g=>g.dispose())
    cache.set(label,result)
  }
  const mesh=new T.Mesh(cache.get(label),material)
  mesh.castShadow=!material.userData.lit
  mesh.receiveShadow=mesh.castShadow
  mesh.name=label
  group.add(mesh)
  return mesh
}
export function createMomo() {
  const root=new T.Group(), body=node(root,'Momo'), waist=node(body,'Gimbal')
  const head=node(waist,'Helmet',0,.635,0)
  const stem=node(head,'Signal mast',0,.20,-.026)
  const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.27})
  const trim=new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.06})
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.17,metalness:.42})
  const led=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0})
  led.userData.lit=true
  led.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight = diffuseColor.rgb * 1.18 + totalEmissiveRadiance;\n#include <opaque_fragment>')
  }
  led.customProgramCacheKey=()=>'momo-led-1'
  root.name='Momo • 01'
  batch(head,'Marine helmet',({box,orb,disc})=>{
    box(0,0,-.016,.589,.44,.437,.171,[0x004798,0x23c4ff])
    box(0,-.012,.037,.57,.404,.36,.158,[0x0075bc,0x21acfb])
    // Ceramic headphone isolators and two concentric ear bearings.
    for(const s of [-1,1]){
      disc(s*.28,-.022,0,.105,.064,navy,'x')
      disc(s*.316,-.022,0,.088,.03,ivory,'x')
      disc(s*.336,-.022,0,.069,.019,blue,'x')
      disc(s*.349,-.022,0,.044,.01,navy,'x')
      disc(s*.357,-.022,0,.029,.01,honey,'x')
      for(let i=0;i<3;i++)box(s*(.092+i*.03),.008,-.234,.014,.063,.014,.006,navy,-.18*s)
    }
    box(0,.01,-.24,.154,.094,.016,.007,navy)
    disc(0,.219,-.026,.057,.019,navy,'y')
    disc(0,.232,-.026,.04,.015,honey,'y')
    orb(-.135,.164,.138,.068,.013,.014,0x91eaff,.18)
  },shell)
  batch(head,'Porthole',({plate,box})=>{
    plate(.164,.568,.38,.108,[0x65ddff,0xd8f9fd])
    plate(.177,.546,.361,.106,[0x02213d,0x091832])
    plate(.192,.522,.341,.105,[0x03426b,0x091433])
    plate(.202,.509,.324,.1,[0x082e49,0x050b22])
    box(0,-.014,-.248,.099,.013,.012,.005,light)
  },glass)
  batch(head,'Screen reflection',({orb,box})=>{
    orb(-.157,.105,.256,.027,.006,.004,0x8adfff,.32)
    orb(-.193,.086,.246,.007,.005,.004,0x91dce9,.32)
    for(const s of [-1,1]){
      orb(s*.157,-.051,.267,.026,.007,.004,0xff8650,.05*s)
      // Slanted chevrons on the back of the helmet stay visible to the player.
      box(.024*s,.014,-.251,.058,.013,.008,.003,mint,-.7*s)
    }
  },led)
  batch(stem,'Mast',({disc,orb})=>{
    disc(0,.067,0,.010,.101,navy,'y')
    disc(0,.103,0,.017,.035,ivory,'y')
    orb(0,.148,0,.046,.046,.046,[orange,honey])
  },shell)
  const beacon=batch(stem,'Beacon',({orb})=>{
    orb(0,.149,.001,.04,.044,.046,0xffc02b)
    orb(-.015,.166,.039,.011,.011,.008,ivory)
  },led)
  const mask=node(head,'Eyes',0,.016,.29)
  const eyes=[], arms=[], feet=[], jets=[]
  for(const s of [-1,1]){
    const eye=node(mask,'Optic '+s,s*.099,0,0)
    eye.rotation.y=s*.27
    batch(eye,'Iris',({box,orb})=>{
      box(0,0,0,.052,.108,.029,.014,[0x15d9ff,0xfff9db])
      orb(0,.008,.012,.019,.043,.007,[0x9efcff,0xfff9db])
    },led)
    eyes.push(eye)
  }
  const smile=node(head,'Smile',0,-.047,.298)
  batch(smile,'Speaker',({orb})=>{
    for(let i=-5;i<=5;i++)orb(i*.006, .011*(i/5)**2,0,.005,.005,.004,mint)
  },led)
  batch(waist,'Cabin',({box,disc,orb})=>{
    disc(0,.405,0,.093,.08,navy,'y')
    orb(0,.279,0,.172,.16,.136,[0x07447f,light])
    box(0,.292,.061,.274,.216,.198,.087,[0x8bbdd4,ivory])
    // Burnt orange rescue collar and its offset clasp.
    disc(0,.404,0,.166,.048,orange,'y')
    disc(0,.424,0,.159,.015,honey,'y')
    box(-.089,.399,.132,.076,.044,.056,.016,honey,-.18)
    box(-.119,.35,.109,.044,.092,.036,.01,orange,-.37)
    disc(0,.297,.161,.077,.025,navy)
    disc(0,.297,.178,.061,.018,blue)
    box(0,.297,-.119,.224,.19,.105,.042,navy)
    box(0,.299,-.152,.21,.167,.067,.03,blue)
    disc(0,.302,-.186,.066,.017,navy)
    disc(0,.302,-.199,.049,.015,ivory)
    disc(0,.302,-.207,.037,.015,navy)
  },shell)
  batch(waist,'Rescue crest',({box,disc})=>{
    for(const s of [-1,1]){
      box(.034*s,.298,.19,.014,.061,.009,.004,ivory)
      box(.016*s,.309,.19,.014,.044,.01,.004,ivory,-.83*s)
    }
    disc(0,.302,-.217,.025,.008,mint)
  },led)
  for(const s of [-1,1]){
    const arm=node(waist,'Flipper '+s,s*.159,.351,0)
    batch(arm,'Glove '+s,({box,orb,disc})=>{
      orb(0,0,0,.046,.052,.053,navy)
      box(0,-.058,0,.062,.097,.07,.026,ivory)
      disc(0,-.105,0,.051,.03,honey,'y')
      orb(0,-.155,0,.063,.071,.067,[0x054795,0x11a6ff])
      orb(-s*.036,-.142,.053,.031,.041,.027,blue)
    },trim)
    arms.push(arm)
    const foot=node(body,'Boot '+s,.088*s,.167,0)
    batch(foot,'Boot shell',({box,disc})=>{
      disc(0,-.035,0,.039,.104,navy,'y')
      disc(0,-.077,0,.057,.035,ivory,'y')
      box(0,-.108,.02,.146,.096,.21,.046,[blue,light])
      box(0,-.14,.02,.151,.049,.218,.024,navy)
      box(0,-.124,.026,.154,.016,.218,.008,honey)
      box(0,-.087,.092,.079,.018,.043,.009,ivory)
    },shell)
    feet.push(foot)
    const pack=node(waist,'Vector '+s,.123*s,.309,-.125)
    batch(pack,'Engine',({box,disc})=>{
      box(0,0,0,.068,.163,.091,.033,[0x1c5ba1,0x83edff])
      disc(0,-.072,0,.042,.044,navy,'y')
      disc(0,-.091,0,.039,.014,orange,'y')
    },shell)
    const jet=node(pack,'Exhaust',0,-.103,0)
    batch(jet,'Ion',({orb})=>{
      orb(0,-.046,0,.025,.075,.025,[blue,mint])
      orb(0,-.022,0,.03,.042,.03,ivory)
    },led)
    jets.push(jet)
  }
  const pulse=node(body,'Pulse',0,.26,0)
  batch(pulse,'Sound wave',({shape})=>{
    shape(new T.RingGeometry(.952,1,56),0,0,0,mint,-Math.PI/2)
  },led)
  let t=0, swing=0,last='',entered=0
  function show(p,dt,motion='Idle',speed=1,lift=0,tint=0,scale=1){
    dt=Math.max(0,Math.min(.1,dt))
    t+=dt
    if(last!==motion){last=motion;entered=t}
    const since=t-entered, walk=motion==='Walk'||motion==='Run', seated=motion.startsWith('Seat')
    const flight=motion==='Flight', worried=motion==='Worried'||motion==='SeatWorried'
    const charging=motion==='Ability',joy=motion==='Happy'||motion==='SeatHappy'||motion==='Greet'
    const rest=motion==='Sleep', bounce=motion==='Bounce'
    const stride=walk?1:0
    swing+=dt*speed*(walk?8:3.7)
    const rock=Math.sin(swing),hop=Math.sin(swing*2)
    root.position.set(p.x,lift,p.z)
    root.rotation.set(0,Math.PI-(p.yaw||0),0)
    root.scale.setScalar(scale)
    const drift= .012*Math.sin(3.1*t)
    const boost=charging?Math.sin(Math.min(1,since/.52)*Math.PI):0
    const baseHeight=seated?-.085:flight?.09+drift*2:bounce?.055+.07*Math.abs(rock):0
    body.position.y=baseHeight
    waist.position.y=walk?.008+.015*Math.abs(rock):drift*(rest?.32:1)+boost*.045
    waist.rotation.set(flight?.22:walk?.11:rest?.16:0,.075*rock*stride,walk?rock*.074:joy?rock*.042:0)
    head.rotation.set((worried?.135:rest?.20:joy?-.05:0)+.032*Math.sin(t*3.2)-boost*.19,.115*Math.sin(t*1.64),.03*rock+(worried?.15:0))
    stem.rotation.z=(walk?.19:.095)*Math.sin(swing-.64)+(worried?.30:0)
    stem.rotation.x=-.14-(flight?.48:0)-boost*.42
    beacon.scale.setScalar(1+.045*Math.sin(5.7*t)+boost*.17)
    led.emissiveIntensity=1+boost*1.5
    const blink=Math.abs((t+1.1)%3.8-1.9),open=rest?.1:Math.min(1,.1+blink*12)
    mask.position.x=.012*Math.sin(1.7*t)
    smile.scale.y=worried?-1:rest?.15:joy?1.42:.78
    smile.scale.x=charging?.55:1
    for(let i=0;i<2;i++){
      const s=i===0?-1:1
      eyes[i].scale.set(joy?1.1:1,open*(worried?.74:joy?.84:1),1)
      eyes[i].rotation.z=s*(worried?.31:charging?-.24:.02)
      arms[i].rotation.set((walk?rock*s*.82:0)-(joy?.35:0)+(rest?-.15:0),0,s*(flight?1.32:charging?1.5:seated?.69:.35+(joy?.39:.015)+.1*hop))
      feet[i].position.y=.167+(walk?Math.max(0,s*rock)*.066:0)
      feet[i].rotation.x=seated?-1.26:flight?.83:walk?-s*rock*.6:0
      feet[i].rotation.y=.085*s
      jets[i].parent.rotation.z=s*(flight?.49:.08)
      jets[i].visible=flight||boost>.05||bounce
      jets[i].scale.y=(flight?2.0:.35+boost)*(.94+.19*Math.sin(30*t+i))
    }
    pulse.visible=charging && since<.74
    pulse.scale.setScalar(.17+Math.min(.74,since)*1.04)
    for(const mat of [shell,trim,glass])mat.emissive.setHex(tint)
    led.emissive.setHex(tint===0x8b241c?0x913014:charging?0x094053:0)
  }
  show({x:0,z:0,yaw:Math.PI},0)
  return {root,body,id:3,show}
}
