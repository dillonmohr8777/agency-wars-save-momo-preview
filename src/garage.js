import * as T from '../vendor/three.js'
import {createMomo} from './momo.js'

const $=id=>document.getElementById(id)
const poses={
 Happy:'Drag Momo to turn him. Tap a move to change his expression.',
 Walk:'Watch the antenna follow each step and the arms counterbalance the boots.',
 Flight:'Turn him around to see the twin thrusters. Fly over Market Street in Explore Philly.',
 Ability:'His visor and chest light up with the pulse. Use J in Momo’s escape stages.',
 Worried:'A dropped signal tilts the antenna and changes his eyes.',
 Sleep:'Standby mode. Even a robot needs a recharge.'
}
function garage(){
 const canvas=document.querySelector('canvas')
 const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.02,20)
 const bot=createMomo()
 scene.add(bot.root,new T.HemisphereLight(0xf4fcff,0x8e9acc,1.68))
 function light(x,y,z,color,power){
  const l=new T.DirectionalLight(color,power)
  l.position.set(x,y,z);scene.add(l)
 }
 light(-2,4,3,0xffffed,2.25);light(2,1,-2,0x47efff,4.5)
 light(-3,1,-2,0xff8542,3.2);light(2,.2,2,0x80bfff,.55)
 const under=new T.Mesh(new T.CircleGeometry(.48,80),new T.MeshBasicMaterial({color:0x04101e,transparent:true,opacity:.66}))
 under.rotation.x=-Math.PI/2;scene.add(under)
 for(const [r,col] of [[.45,0x16b5d8],[.38,0x21537a]]){
  const m=new T.Mesh(new T.RingGeometry(r-.005,r,70),new T.MeshBasicMaterial({color:col}))
  m.position.y=.002;m.rotation.x=-Math.PI/2;scene.add(m)
 }
 function size(){
  let {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  gl.setPixelRatio(Math.min(devicePixelRatio,2));gl.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix()
  camera.position.set(0,.78,Math.max(2.42,1.96/camera.aspect))
  camera.lookAt(0,.455,0)
 }
 size()
 new ResizeObserver(size).observe(canvas)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 let pose='Happy',yaw=-.26,angle=yaw,down=null,paused=reduced,elapsed=0,prev=0
 function pause(){ $('pause').textContent=paused?'Play motion':'Pause motion' }
 pause()
 $('pause').onclick=()=>{paused=!paused;pause()}
 $('left').onclick=()=>angle-=Math.PI/3
 $('right').onclick=()=>angle+=Math.PI/3
 $('center').onclick=()=>angle=0
 for(const btn of document.querySelectorAll('[data-act]')){
  btn.onclick=()=>{
   pose=btn.dataset.act;elapsed=0
   for(const b of document.querySelectorAll('[data-act]'))b.setAttribute('aria-pressed',String(btn===b))
   $('note').textContent=poses[pose]
   if(pose==='Flight')angle=2.7
   else if(pose==='Happy'||pose==='Ability'||pose==='Worried')angle=-.16
  }
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down=[e.pointerId,e.clientX,angle]}
 canvas.onpointermove=e=>{if(down&&e.pointerId===down[0])angle=down[2]+(e.clientX-down[1])*.014}
 canvas.onlostpointercapture=()=>down=null
 canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.4:.4}}
 function render(ms){
  const dt=Math.min(.08, Math.max(0,(ms-prev)/1000));prev=ms
  yaw=paused?angle:yaw+(angle-yaw)*Math.min(1,dt*14)
  if(!paused)elapsed+=dt
  const change=pose==='Ability'&&elapsed>1.15
  if(change){bot.show({x:0,z:0},0,'Idle');elapsed=0}
  bot.show({x:0,z:0,yaw:Math.PI-yaw},paused?0:dt,pose,1,pose==='Flight'?.073:.012)
  gl.render(scene,camera)
  document.body.classList.add('loaded')
  requestAnimationFrame(render)
 }
 requestAnimationFrame(render)
}
try{garage()}catch{ $('status').textContent='Turn on WebGL to inspect the model.' }
