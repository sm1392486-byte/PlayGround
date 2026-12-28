import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x79aeca);
scene.fog = new THREE.Fog(0x79aeca, 150, 380);
const camera = new THREE.PerspectiveCamera(52, innerWidth/innerHeight, .1, 800);

scene.add(new THREE.HemisphereLight(0xd8efff,0x52604a,2.4));
const sun = new THREE.DirectionalLight(0xfff2cb,3.8); sun.position.set(-80,120,-40); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;
scene.add(sun);

// procedural asphalt texture
function texture(colorA,colorB,size=256){
 const c=document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d');
 x.fillStyle=colorA;x.fillRect(0,0,size,size); for(let i=0;i<900;i++){x.fillStyle=i%3?colorB:'rgba(255,255,255,.12)';const s=Math.random()*2+.5;x.fillRect(Math.random()*size,Math.random()*size,s,s)}
 const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(8,180); t.anisotropy=8; return t;
}

// environment
const roadTex=texture('#252a28','#56605c');
const road=new THREE.Mesh(new THREE.PlaneGeometry(18,900),new THREE.MeshStandardMaterial({map:roadTex,roughness:.85}));
road.rotation.x=-Math.PI/2; road.position.z=-270; road.receiveShadow=true; scene.add(road);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(800,900),new THREE.MeshStandardMaterial({color:0x5c783e,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.z=-270;ground.position.y=-.04;ground.receiveShadow=true;scene.add(ground);

// curbs
for(let side of [-1,1]){const curb=new THREE.Mesh(new THREE.BoxGeometry(.55,.18,900),new THREE.MeshStandardMaterial({color:0xe8e2d5,roughness:.7}));curb.position.set(side*9,-.02,-270);curb.receiveShadow=true;scene.add(curb);
 for(let i=0;i<45;i++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.58,.2,5),new THREE.MeshStandardMaterial({color:i%2?0xd82b24:0xf1eee4}));stripe.position.set(side*9,.01,-20-i*19);scene.add(stripe)} }
// lane markers
for(let i=0;i<60;i++){for(let x of [-3,3]){const mark=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,5),new THREE.MeshBasicMaterial({color:0xe8ece6}));mark.position.set(x,.012,-10-i*15);scene.add(mark)}}

// mountains and scenery
const mountainMat=new THREE.MeshStandardMaterial({color:0x62725c,roughness:1});
for(let i=0;i<18;i++){const h=25+Math.random()*45,r=30+Math.random()*25;const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,7),mountainMat);m.position.set((i%2?-1:1)*(75+Math.random()*85),h/2-2,-430+i*38);m.rotation.y=Math.random();scene.add(m)}
const treeMat=new THREE.MeshStandardMaterial({color:0x294d34,roughness:.9});
for(let i=0;i<160;i++){const side=Math.random()<.5?-1:1;const z=-430+Math.random()*650,x=side*(11+Math.random()*55);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,2,5),new THREE.MeshStandardMaterial({color:0x4c3a29}));trunk.position.set(x,1,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(1.5+Math.random(),4+Math.random()*2,7),treeMat);crown.position.set(x,4,z);crown.castShadow=true;scene.add(crown)}

function makeCar(color,player=false){
 const g=new THREE.Group();
 const paint=new THREE.MeshPhysicalMaterial({color,metalness:.7,roughness:.22,clearcoat:1,clearcoatRoughness:.12});
 const body=new THREE.Mesh(new THREE.BoxGeometry(3.3,1,7),paint);body.position.y=.9;body.castShadow=true;g.add(body);
 const hood=new THREE.Mesh(new THREE.BoxGeometry(3.05,.55,2.1),paint);hood.position.set(0,1.48,-2.25);hood.rotation.x=-.12;hood.castShadow=true;g.add(hood);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.65,.95,2.55),new THREE.MeshPhysicalMaterial({color:0x10191b,metalness:.25,roughness:.12,clearcoat:.8}));cabin.position.set(0,1.85,.15);cabin.castShadow=true;g.add(cabin);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(2.5,.12,1.45),paint);roof.position.set(0,2.35,.35);g.add(roof);
 // front and rear lights
 for(let s of [-1,1]){let hl=new THREE.Mesh(new THREE.BoxGeometry(.55,.18,.05),new THREE.MeshStandardMaterial({color:0xeef7ff,emissive:0xbfe5ff,emissiveIntensity:3}));hl.position.set(s*.95,.95,-3.53);g.add(hl);let tail=new THREE.Mesh(new THREE.BoxGeometry(.7,.16,.05),new THREE.MeshStandardMaterial({color:0xff1a18,emissive:0xff0000,emissiveIntensity:2}));tail.position.set(s*.95,.95,3.53);g.add(tail)}
 // wheels
 g.userData.wheels=[];
 for(let sx of [-1,1])for(let sz of [-1,1]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.66,.66,.42,20),new THREE.MeshStandardMaterial({color:0x090909,roughness:.8}));w.rotation.z=Math.PI/2;w.position.set(sx*1.78,.66,sz*2.15);w.castShadow=true;g.add(w);g.userData.wheels.push(w)}
 // spoiler
 if(player){const sp=new THREE.Mesh(new THREE.BoxGeometry(3.2,.12,.55),paint);sp.position.set(0,1.75,3.15);g.add(sp);for(let s of [-1,1]){const st=new THREE.Mesh(new THREE.BoxGeometry(.1,.7,.1),paint);st.position.set(s*1.25,1.4,3.15);g.add(st)}}
 g.userData.damage=0;return g;
}
const player=makeCar(0xd84a20,true);player.position.set(-2,0,8);scene.add(player);
const rival=makeCar(0x286fe5,false);rival.position.set(2.7,0,-8);scene.add(rival);

// particles
const sparks=[];
function spark(pos){for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.045,4,4),new THREE.MeshBasicMaterial({color:i%3?0xffaa22:0xffffff}));m.position.copy(pos);m.userData.v=new THREE.Vector3((Math.random()-0.5)*.38,Math.random()*.35,(Math.random()-0.5)*.38);m.userData.life=1;scene.add(m);sparks.push(m)}}

let started=false, racing=false, finished=false, countdownActive=false;
let speed=184, steer=0, throttle=false, braking=false, slowmo=false, damage=0, impactCooldown=0, lap=1;
let raceStart=0, lapStart=0, raceTime=0, bestLap=Infinity, distance=0, checkpoint=0, position=2;
const keys={};
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(e.key.toLowerCase()))e.preventDefault()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function hold(id,down,up){const el=document.querySelector(id);el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down()});el.addEventListener('pointerup',()=>up());el.addEventListener('pointercancel',()=>up())}
hold('#left',()=>steer=-1,()=>steer=0);hold('#right',()=>steer=1,()=>steer=0);hold('#gas',()=>throttle=true,()=>throttle=false);hold('#brake',()=>braking=true,()=>braking=false);

function formatTime(ms){const m=Math.floor(ms/60000),s=Math.floor((ms%60000)/1000),c=Math.floor((ms%1000)/10);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(c).padStart(2,'0')}`}
function showMessage(label,text,duration=1200){const msg=document.querySelector('#message');document.querySelector('#messageLabel').textContent=label;document.querySelector('#messageText').textContent=text;msg.classList.remove('hot');void msg.offsetWidth;msg.classList.add('hot');clearTimeout(showMessage.timer);showMessage.timer=setTimeout(()=>{document.querySelector('#messageLabel').textContent='CHECKPOINT';document.querySelector('#messageText').textContent='PERFECT LINE';msg.classList.remove('hot')},duration)}

function startCountdown(){
 countdownActive=true;racing=false;const cd=document.querySelector('#countdown');let n=3;
 cd.textContent=n;cd.classList.remove('go','pop');void cd.offsetWidth;cd.classList.add('pop');
 const timer=setInterval(()=>{n--;if(n>0){cd.textContent=n;cd.className='pop'}else if(n===0){cd.textContent='GO';cd.className='go pop'}else{clearInterval(timer);cd.textContent='';countdownActive=false;racing=true;raceStart=performance.now();lapStart=raceStart;started=true}},700)
}
document.querySelector('#startBtn').onclick=()=>{document.querySelector('#start').classList.add('gone');startCountdown()};

let roadOffset=0;
function updateRace(now,dt){
 if(!racing||finished)return;
 raceTime=now-raceStart;
 distance+=speed*dt*.055;
 if(distance>900){distance-=900;lap++;lapStart=now;showMessage('LAP','LAP '+lap+' / 3',1500);if(lap>3){finishRace()}}
 checkpoint=Math.floor(distance/225)%4;
 position=speed>175?1:2;
 document.querySelector('#lap').textContent=Math.min(lap,3)+' / 3';
 document.querySelector('#position').textContent=position;
}
function finishRace(){
 racing=false;finished=true;
 if(raceTime<600000){const lapTime=nowLapTime();if(lapTime<bestLap)bestLap=lapTime}
 position=speed>175?1:2;
 document.querySelector('#results').classList.add('show');
 document.querySelector('#resultTitle').innerHTML=(position===1?'1ST':'2ND')+' <i>PLACE</i>';
 document.querySelector('#raceTime').textContent=formatTime(raceTime);document.querySelector('#bestLap').textContent=formatTime(bestLap===Infinity?raceTime:bestLap);document.querySelector('#finalDamage').textContent=Math.round(damage)+'%';
}
function nowLapTime(){return performance.now()-lapStart}

function resetRace(){
 started=false;racing=false;finished=false;speed=184;steer=0;throttle=false;braking=false;slowmo=false;damage=0;impactCooldown=0;lap=1;raceTime=0;bestLap=Infinity;distance=0;checkpoint=0;position=2;roadOffset=0;player.position.set(-2,0,8);rival.position.set(2.7,0,-8);
 document.querySelector('#lap').textContent='1 / 3';document.querySelector('#position').textContent='2';document.querySelector('#damage').style.width='0%';document.querySelector('#results').classList.remove('show');document.querySelector('#start').classList.add('gone');startCountdown();
}
document.querySelector('#restartBtn').onclick=resetRace;

function update(dt){
 dt=Math.min(dt,.035)*(slowmo?.28:1);
 const left=keys.arrowleft||keys.a||false,right=keys.arrowright||keys.d||false,gas=keys.arrowup||keys.w||throttle,brake=keys.arrowdown||keys.s||braking;
 steer+=( ((left?-1:0)+(right?1:0))-steer)*Math.min(1,dt*8);
 let target=gas?210:brake?55:155;if(slowmo)target=95;
 speed+=(target-speed)*dt*.65;
 roadOffset+=speed*dt*.055;
 roadTex.offset.y=roadOffset;
 player.position.x+=steer*dt*(speed*.018);player.position.x*=.995;player.position.x=Math.max(-7.5,Math.min(7.5,player.position.x));player.rotation.z=-steer*.055;player.rotation.y=-steer*.08;
 // rival AI, weaving around player
 rival.position.z+=dt* (7.5 - speed*.012); if(rival.position.z>22)rival.position.z=-35;
 rival.position.x=2.7+Math.sin(performance.now*.0011)*1.8+rival.position.z*.008;
 rival.rotation.y=Math.sin(performance.now*.001)*.08;
 for(const w of player.userData.wheels)w.rotation.x-=speed*dt*.08;
 for(const w of rival.userData.wheels)w.rotation.x-=speed*dt*.08;
 const dist=player.position.distanceTo(rival);
 if(dist<4.2&&impactCooldown<=0){impactCooldown=2.8;damage=Math.min(100,damage+(3.5+(speed-170)*.06));player.position.x-=steer>.0?-.8:.8;spark(player.position.clone().add(new THREE.Vector3(0,1,1)));slowmo=true;document.querySelector('#slowmo').classList.add('show');setTimeout(()=>{slowmo=false;document.querySelector('#slowmo').classList.remove('show')},1400);const msg=document.querySelector('#message');msg.classList.remove('hot');void msg.offsetWidth;msg.classList.add('hot');document.querySelector('#messageText').textContent='COLLISION!'}
 impactCooldown-=dt;
 // camera
 const targetCam=new THREE.Vector3(player.position.x*.65,5.6,player.position.z+15);camera.position.lerp(targetCam,.09);camera.lookAt(player.position.x*.2,1,-9);
 // sparks
 for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.userData.life-=dt*1.8;p.position.add(p.userData.v.clone().multiplyScalar(dt*9));p.userData.v.y-=dt*4;p.scale.setScalar(p.userData.life);if(p.userData.life<=0){scene.remove(p);sparks.splice(i,1)}}
 // gui
 document.querySelector('#speed').textContent=Math.round(speed);document.querySelector('#gear').textContent=speed>195?6:speed>145?5:speed>95?4:3;document.querySelector('#damage').style.width=damage+'%';
 road.position.z=-270-roadOffset*.12;
}

const map=document.querySelector('#map'),ctx=map.getContext('2d');
function drawMap(){ctx.clearRect(0,0,180,180);ctx.save();ctx.translate(90,90);ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-38,70);ctx.bezierCurveTo(-55,-20,-30,-70,0,-72);ctx.bezierCurveTo(30,-74,55,-20,38,70);ctx.stroke();ctx.strokeStyle='#eef5ef';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ff5627';ctx.beginPath();ctx.arc(player.position.x*2.5,45,5,0,7);ctx.fill();ctx.fillStyle='#2b79ff';ctx.beginPath();ctx.arc(rival.position.x*2.5,28,4,0,7);ctx.fill();ctx.restore();requestAnimationFrame(drawMap)}drawMap();

let last=performance.now();
function loop(now){
 const dt=(now-last)/1000;last=now;
 if(racing)updateRace(now,dt);
 if(started&&racing)update(dt);else if(!started&&!countdownActive){camera.position.set(8,5.5,24);camera.lookAt(0,1,-4)}
 renderer.render(scene,camera);requestAnimationFrame(loop)
}
requestAnimationFrame(loop);

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
