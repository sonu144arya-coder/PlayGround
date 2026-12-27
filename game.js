(() => {
'use strict';
const canvas=document.getElementById('world'),ctx=canvas.getContext('2d',{alpha:false}),mini=document.getElementById('minimap'),mctx=mini.getContext('2d');
const W=2400,H=2050,SX=.68,SY=.34,player={x:470,y:610,face:.7,speed:0,health:100,outfit:0,vehicle:null};
const keys=new Set(),cars=[],npcs=[],animals=[],trees=[],buildings=[],shots=[],drones=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const project=(x,y)=>({x:(x-y)*SX,y:(x+y)*SY});
let width=0,height=0,dpr=1,camX=0,camY=0,last=performance.now(),elapsed=0,active=false,menuOpen=false,toastTimer=0,shotCooldown=0,missionStage=0,outfit=0,dayTime=.72,weapon=0,cash=2450,heat=0;
const weaponData=[{name:'SIDEARM',icon:'⌁',rate:.28,speed:650,color:'#f4d296'},{name:'CARBINE',icon:'╱',rate:.12,speed:850,color:'#a9dbbc'},{name:'FLARE LAUNCHER',icon:'✳',rate:.7,speed:360,color:'#ff9869'}];
const outfitNames=['COASTAL CLASSIC','CITY CASUAL','TRAIL READY','NIGHT SHIFT'],outfitColors=['#314a4e','#b77d52','#7b8062','#272f35'];
function resize(){dpr=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize();
function addBuilding(x,y,w,h,story,color,type='home',label=''){buildings.push({x,y,w,h,story,color,type,label,seed:buildings.length+3})}
function seedWorld(){
 addBuilding(375,510,118,92,66,'#e4d7bf','home','DE SANTA RESIDENCE');
 [[690,350,112,86,54,'#cfbca0'],[835,615,94,105,73,'#ddd1bb'],[295,830,100,92,53,'#c7b393'],[605,930,115,95,66,'#dbceb8'],[355,1180,130,100,88,'#c6c7b2'],[890,290,120,105,92,'#d7c6a9']].forEach(b=>addBuilding(...b));
 const town=[[760,760,130,120,130,'#bc9d78','shop','MORNING STAR MARKET'],[970,760,145,120,180,'#95a79f','apartment'],[1190,760,120,120,230,'#d3c4a8','office'],[1420,760,130,120,150,'#aa8d71','shop','PAWN & PLAY'],[760,1010,140,130,160,'#c9b394','garage','AUTO REPAIR'],[1000,1010,130,130,250,'#a8b7ae','apartment'],[1220,1010,120,130,195,'#c5a989','shop','AMARO ARMS'],[1430,1010,150,130,205,'#d2c6af','office'],[850,1260,140,120,145,'#bba181','apartment'],[1100,1260,160,120,230,'#d6c9b1','office'],[1360,1260,140,120,172,'#b29372','shop','SUNSET DELI'],[1560,1260,120,130,205,'#9baca5','apartment']];town.forEach(b=>addBuilding(...b));
 addBuilding(1730,260,220,150,102,'#7c8980','base','AIR STATION 9');addBuilding(1990,260,185,160,93,'#a6a18b','base');addBuilding(1815,490,115,105,125,'#8e9b91','base','CONTROL TOWER');addBuilding(440,1600,140,125,70,'#8e9270','ranger','RANGER OUTPOST');
 for(let i=0;i<38;i++){const x=170+rnd(i+1)*1440,y=190+rnd(i+64)*1370;if((x>720&&x<1610&&y>700&&y<1420)||(x>1680&&y<610))continue;trees.push({x,y,r:20+rnd(i+191)*18,palm:x>1700&&y>650,seed:i})}
 for(let i=0;i<24;i++){const x=900+rnd(i+500)*660,y=820+rnd(i+700)*570;npcs.push({x,y,homeX:x,homeY:y,phase:rnd(i+60)*6.28,shirt:['#d4a47c','#8ab0a7','#c2bd9a','#b98570'][i%4],seed:i})}
 const specs=[[560,950,0,'#ba5145','COUPE'],[1140,940,0,'#d2aa70','SEDAN'],[1515,946,0,'#596b70','PICKUP'],[900,945,Math.PI,'#5d7e78','ROADSTER'],[1080,505,Math.PI/2,'#b84e46','MUSCLE'],[1080,1450,Math.PI/2,'#d3d0c3','VAN'],[1660,1000,0,'#777b72','BIKE'],[430,615,Math.PI/2,'#527879','WAGON'],[1870,720,0,'#d8bd8c','JEEP'],[1940,550,Math.PI/2,'#7e8777','PATROL']];
 specs.forEach((c,i)=>cars.push({x:c[0],y:c[1],angle:c[2],color:c[3],type:c[4],occupied:false,speed:0,seed:i,traffic:i===1||i===3,dir:i===3?-1:1}));
 for(let i=0;i<8;i++)animals.push({x:180+rnd(i+88)*420,y:1430+rnd(i+108)*440,phase:rnd(i+21)*5,type:i%2?'deer':'coyote'});
 for(let i=0;i<4;i++)drones.push({x:1790+rnd(i+9)*300,y:240+rnd(i+40)*300,alive:true,phase:i*2});
}
seedWorld();
function screen(x,y){const p=project(x,y);return{x:p.x-camX+width/2,y:p.y-camY+height*.56}}
function rawPoly(points,fill,stroke=null,line=1){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke()}}
function polygon(points,fill,stroke=null,line=1){rawPoly(points.map(([x,y])=>{const p=screen(x,y);return[p.x,p.y]}),fill,stroke,line)}
function shade(hex,amount){const h=hex.replace('#','');let r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16);return`rgb(${clamp(r+amount,0,255)},${clamp(g+amount,0,255)},${clamp(b+amount,0,255)})`}
function worldPoly(points,fill,stroke){const ps=points.map(([x,y])=>{const p=screen(x,y);return[p.x,p.y]});rawPoly(ps,fill,stroke)}
function drawGround(){
 ctx.fillStyle='#84947d';ctx.fillRect(0,0,width,height);polygon([[0,0],[W,0],[W,H],[0,H]],'#89937b');
 polygon([[0,1270],[600,1320],[820,2050],[0,2050]],'#43684e');polygon([[1750,0],[2400,0],[2400,2050],[2110,2050],[2020,1510],[2090,1050],[1940,640]],'#317984');polygon([[1770,0],[1840,0],[2040,550],[2120,1050],[2060,1530],[2180,2050],[2095,2050],[1980,1530],[2010,1050],[1920,565]],'#d2bf92');
 polygon([[0,1380],[230,1360],[410,1610],[245,1880],[0,1930]],'#315d46');polygon([[390,1300],[660,1320],[725,1600],[490,1700],[350,1530]],'#688060');polygon([[1660,90],[2210,100],[2240,610],[1640,620]],'#777f70');
 const roadsX=[390,760,1080,1440,1740];roadsX.forEach((x,i)=>{const a=screen(x,120),b=screen(x,1850);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#b9b29f';ctx.lineWidth=i===2?55:43;ctx.stroke();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=i===2?'#555c56':'#60645d';ctx.lineWidth=i===2?48:36;ctx.stroke();ctx.beginPath();ctx.setLineDash([12,17]);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#d0c4a2';ctx.lineWidth=1.6;ctx.stroke();ctx.setLineDash([])});
 [500,950,1430].forEach((y,i)=>{const a=screen(80,y),b=screen(2200,y);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#b9b29f';ctx.lineWidth=i===1?58:42;ctx.stroke();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=i===1?'#555c56':'#60645d';ctx.lineWidth=i===1?50:35;ctx.stroke();ctx.beginPath();ctx.setLineDash([13,18]);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#d0c4a2';ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([])});
 const r1=screen(1660,350),r2=screen(2200,350);ctx.beginPath();ctx.moveTo(r1.x,r1.y);ctx.lineTo(r2.x,r2.y);ctx.strokeStyle='#555a53';ctx.lineWidth=54;ctx.stroke();ctx.beginPath();ctx.moveTo(r1.x,r1.y);ctx.lineTo(r2.x,r2.y);ctx.setLineDash([8,10]);ctx.strokeStyle='#ded9c6';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
 for(let i=0;i<28;i++){const x=250+rnd(i+100)*1450,y=300+rnd(i+240)*1450;if((x<680&&y<1350)||(x>730&&x<1610&&y>700&&y<1390))continue;const p=screen(x,y);ctx.fillStyle=i%3?'#8f9a7a':'#a2a186';ctx.beginPath();ctx.ellipse(p.x,p.y,11,5,0,0,Math.PI*2);ctx.fill()}
}
function drawBuilding(b){
 const{x,y,w,h,story,color}=b,corners=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],base=corners.map(([a,c])=>{const p=screen(a,c);return[p.x,p.y]}),top=base.map(([a,c])=>[a,c-story]);
 rawPoly([top[1],top[2],base[2],base[1]],shade(color,-20));rawPoly([top[2],top[3],base[3],base[2]],shade(color,-38));rawPoly(top,color,'#fff2d21c');
 if(b.type==='home')rawPoly([[x+29,y+17],[x+w-22,y+17],[x+w-22,y+h-18],[x+29,y+h-18]].map(([a,c])=>{const p=screen(a,c);return[p.x,p.y-story-2]}),'#a27659');
 if(['apartment','office','base'].includes(b.type)){const cols=Math.max(2,Math.floor(w/44)),rows=Math.max(2,Math.floor(story/34));for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const p=project(x+14+i*(w-28)/cols,y+13+j*(h-26)/rows);ctx.fillStyle=(j===0&&rnd(i+b.seed)>.84)?'#efc58a':'#435b59';ctx.fillRect(p.x-camX+width/2-3,p.y-camY+height*.56-story+6+j*2,7,9)}}
 else if(b.type!=='home')rawPoly([[x+w*.25,y+h*.26],[x+w*.77,y+h*.26],[x+w*.77,y+h*.72],[x+w*.25,y+h*.72]].map(([a,c])=>{const p=screen(a,c);return[p.x,p.y-story-2]}),'#58695f');
 const baseMid=screen(x+w*.5,y+h*.5);ctx.fillStyle='#1d282637';ctx.beginPath();ctx.ellipse(baseMid.x+12,baseMid.y+8,w*.24,h*.13,-.1,0,Math.PI*2);ctx.fill();const door=screen(x+w*.78,y+h);ctx.fillStyle='#725b46';ctx.fillRect(door.x-4,door.y-story*.58,8,story*.58);
 if(b.label){ctx.font='7px monospace';ctx.textAlign='center';ctx.fillStyle='#f0e2bf';ctx.fillText(b.label,baseMid.x,baseMid.y-story-10);ctx.textAlign='left'}
}
function drawTree(t){const p=screen(t.x,t.y),crown=t.palm?24:25+t.r*.32;ctx.fillStyle='#25332844';ctx.beginPath();ctx.ellipse(p.x+8,p.y+5,crown*.9,crown*.48,-.4,0,7);ctx.fill();ctx.fillStyle=t.palm?'#755e42':'#71583d';ctx.fillRect(p.x-3,p.y-25,6,27);
 if(t.palm){ctx.strokeStyle='#476b48';ctx.lineWidth=4;for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.beginPath();ctx.moveTo(p.x,p.y-24);ctx.quadraticCurveTo(p.x+Math.cos(a)*14,p.y-45+Math.sin(a)*8,p.x+Math.cos(a)*32,p.y-37+Math.sin(a)*20);ctx.stroke()}ctx.fillStyle='#729253';ctx.beginPath();ctx.arc(p.x,p.y-25,6,0,7);ctx.fill()}else{ctx.fillStyle=['#47754c','#507d50','#3f6b49','#5c8052'][t.seed%4];ctx.beginPath();ctx.ellipse(p.x,p.y-27,crown,crown*.78,-.2,0,7);ctx.fill();ctx.fillStyle='#ffffff12';ctx.beginPath();ctx.ellipse(p.x-7,p.y-35,crown*.48,crown*.27,-.4,0,7);ctx.fill()}}
function drawCar(car){const len=car.type==='BIKE'?60:['PICKUP','VAN'].includes(car.type)?105:88,wid=car.type==='BIKE'?22:43,ux=Math.cos(car.angle),uy=Math.sin(car.angle),vx=-uy,vy=ux,point=(along,side)=>[car.x+ux*along+vx*side,car.y+uy*along+vy*side];
 const body=[point(-len/2,-wid/2),point(len/2,-wid/2),point(len/2,wid/2),point(-len/2,wid/2)];worldPoly(body,'#18232166');
 for(const s of [-1,1])for(const a of [-.29,.29]){const pt=point(len*a,wid*.56*s),p=screen(pt[0],pt[1]);ctx.fillStyle='#171d1c';ctx.beginPath();ctx.ellipse(p.x,p.y-4,8,4,0,0,7);ctx.fill()}
 worldPoly(body,car.color,'#f4dfbc66');const roof=[point(-len*.22,-wid*.36),point(len*.2,-wid*.36),point(len*.2,wid*.36),point(-len*.22,wid*.36)].map(([x,y])=>{const p=screen(x,y);return[p.x,p.y-12]});rawPoly(roof,car.type==='BIKE'?'#252f2c':shade(car.color,15),'#fff3d533');
 const windshield=[point(len*.19,-wid*.32),point(len*.39,-wid*.32),point(len*.39,wid*.32),point(len*.19,wid*.32)].map(([x,y])=>{const p=screen(x,y);return[p.x,p.y-8]});rawPoly(windshield,'#9bb7b5');
 if(car.type!=='BIKE'){const rear=[point(-len*.4,-wid*.34),point(-len*.23,-wid*.34),point(-len*.23,wid*.34),point(-len*.4,wid*.34)].map(([x,y])=>{const p=screen(x,y);return[p.x,p.y-8]});rawPoly(rear,'#91a5a0');const nose=screen(car.x+ux*len*.44,car.y+uy*len*.44);ctx.fillStyle='#f5dfb1';ctx.fillRect(nose.x-2,nose.y-8,4,3)}
 if(car.occupied){const p=screen(car.x,car.y);ctx.fillStyle='#192623';ctx.beginPath();ctx.arc(p.x,p.y-18,5,0,7);ctx.fill()}}
function drawPerson(x,y,color,face=0,main=false){const p=screen(x,y),bob=main?Math.sin(elapsed*10)*1.5:Math.sin(elapsed*2+x)*.8;ctx.fillStyle='#1a252638';ctx.beginPath();ctx.ellipse(p.x+3,p.y+5,10,5,-.3,0,7);ctx.fill();ctx.save();ctx.translate(p.x,p.y+bob);ctx.rotate(face*.18);ctx.fillStyle='#263039';ctx.beginPath();ctx.ellipse(-4,3,3,7,-.2,0,7);ctx.ellipse(4,3,3,7,.2,0,7);ctx.fill();ctx.fillStyle=main?outfitColors[outfit]:color;ctx.beginPath();ctx.ellipse(0,-5,8,10,0,0,7);ctx.fill();ctx.fillStyle='#d2a27f';ctx.beginPath();ctx.arc(0,-17,6.1,0,7);ctx.fill();ctx.fillStyle='#4b3b32';ctx.beginPath();ctx.arc(0,-20,6,Math.PI,7);ctx.fill();ctx.fillStyle='#f0dfc8';ctx.fillRect(-6,-8,2,7);ctx.fillRect(4,-8,2,7);ctx.restore();if(main){ctx.fillStyle='#f1c18b';ctx.beginPath();ctx.arc(p.x,p.y-31,2,0,7);ctx.fill()}}
function drawAnimal(a){const p=screen(a.x,a.y),bob=Math.sin(elapsed*2+a.phase)*2;ctx.fillStyle='#27372c';ctx.beginPath();ctx.ellipse(p.x,p.y-5+bob,a.type==='deer'?13:10,6,-.1,0,7);ctx.fill();ctx.fillStyle='#705b43';ctx.beginPath();ctx.ellipse(p.x+9,p.y-10+bob,4,6,.45,0,7);ctx.fill();if(a.type==='deer'){ctx.strokeStyle='#c2a876';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x+9,p.y-15+bob);ctx.lineTo(p.x+7,p.y-23+bob);ctx.lineTo(p.x+4,p.y-26+bob);ctx.moveTo(p.x+9,p.y-18+bob);ctx.lineTo(p.x+13,p.y-24+bob);ctx.stroke()}}
function drawDrone(d){if(!d.alive)return;const p=screen(d.x,d.y),z=Math.sin(elapsed*2+d.phase)*8;ctx.fillStyle='#14201d55';ctx.beginPath();ctx.ellipse(p.x+5,p.y+17,12,5,0,0,7);ctx.fill();ctx.strokeStyle='#a5b2a1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-10,p.y-5-z);ctx.lineTo(p.x+10,p.y-5-z);ctx.stroke();ctx.fillStyle='#97aaa0';ctx.fillRect(p.x-7,p.y-9-z,14,9);ctx.fillStyle='#efb77d';ctx.fillRect(p.x-2,p.y-7-z,4,3)}

function collides(x,y){if(x<90||x>1730||y<70||y>1940)return true;if(x>1770&&y<1200)return true;for(const b of buildings){if(x>b.x-12&&x<b.x+b.w+12&&y>b.y-12&&y<b.y+b.h+12)return true}return false}
function update(dt){
 if(!active||menuOpen)return;
 elapsed+=dt;dayTime=(dayTime+dt/360)%1;shotCooldown=Math.max(0,shotCooldown-dt);
 let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);let dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
 if(player.vehicle){const car=player.vehicle;let throttle=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);car.speed+=(throttle*520-dt*180*car.speed)*dt;car.speed=clamp(car.speed,-90,260);if(Math.abs(car.speed)>8){car.angle+=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)*dt*1.7*Math.sign(car.speed)}const nx=car.x+Math.cos(car.angle)*car.speed*dt,ny=car.y+Math.sin(car.angle)*car.speed*dt;if(!collides(nx,ny)){car.x=nx;car.y=ny}else car.speed*=-.2;player.x=car.x;player.y=car.y}else{const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;const speed=(keys.has('shift')?155:92)*(keys.has('shift')?1:1);const nx=player.x+dx*speed*dt,ny=player.y+dy*speed*dt;if(!collides(nx,player.y))player.x=nx;if(!collides(player.x,ny))player.y=ny;if(dx||dy)player.face=Math.atan2(dy,dx);player.speed=Math.hypot(dx,dy)}
 for(const n of npcs){n.x+=Math.cos(n.phase)*dt*5;n.y+=Math.sin(n.phase*.7)*dt*4;if(Math.random()<.004)n.phase+=1.2}
 for(const c of cars){if(c.traffic&&!c.occupied){c.y+=c.dir*(35+1.4*c.seed)*dt;if(c.y>1600)c.y=500;if(c.y<480)c.y=1580}}
 for(const a of animals){a.x+=Math.cos(a.phase+elapsed*.08)*dt*5;a.y+=Math.sin(a.phase+elapsed*.06)*dt*3}
 for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.life<=0)shots.splice(i,1);else for(const d of drones){if(d.alive&&Math.hypot(d.x-s.x,d.y-s.y)<22){d.alive=false;shots.splice(i,1);cash+=50;heat=Math.max(0,heat-1);showToast('+ $50  DRONE DISABLED');break}}}
 camX=clamp(project(player.x,player.y).x,-(W*.65-SX)+200,(W*.65+width*.8));camY=clamp(project(player.x,player.y).y,-300,height*.9);
 updateMission();updateHUD();}
function updateMission(){const pickup={x:560,y:950},base={x:470,y:610};if(missionStage===0&&dist(player,pickup)<70){missionStage=1;cash+=500;showToast('$500  COASTAL PICKUP');document.getElementById('mission-count').textContent='1 / 2';document.getElementById('mission-label').textContent='RETURN TO THE HILLS';document.getElementById('mission-bar').style.width='50%'}else if(missionStage===1&&dist(player,base)<90){missionStage=2;document.getElementById('mission-title').textContent='THE CITY OPENS';document.getElementById('mission-copy').textContent='The parcel is safe. Explore San Amaro and take the wheel.';document.getElementById('mission-label').textContent='MISSION COMPLETE';document.getElementById('mission-count').textContent='2 / 2';document.getElementById('mission-bar').style.width='100%';showToast('MISSION COMPLETE  + FREEROAM')}}
function updateHUD(){
 const h=document.getElementById('health');
 h.textContent=String(Math.ceil(player.health));
 const bar=h.parentElement.querySelector('em'); if(bar)bar.style.width=player.health+'%';
 document.getElementById('cash').textContent=cash.toLocaleString();
 document.getElementById('wanted').textContent='★'.repeat(heat)+'☆'.repeat(5-heat);
 let zone='SAN AMARO';
 if(player.x<650&&player.y<1000)zone='HILLS';
 if(player.x>1750)zone='AIRFIELD';
 if(player.y>1400)zone='JUNGLE';
 document.getElementById('district').textContent=zone;
 document.getElementById('map-zone').textContent=zone;
 const mins=Math.floor((dayTime*24)%24),hour=String(mins).padStart(2,'0'),sec=String(Math.floor((dayTime*1440)%60)).padStart(2,'0');
 document.getElementById('clock').textContent=hour+':'+sec;
}
function interactionNear(){if(player.vehicle)return {label:'EXIT VEHICLE',action:'exit'};for(const c of cars){if(!c.occupied&&dist(player,c)<75)return {label:'ENTER '+c.type,action:'enter',car:c}}if(dist(player,{x:470,y:610})<80)return {label:'CHANGE CLOTHES',action:'outfits'};if(dist(player,{x:1220,y:1010})<80)return {label:'COLLECT WEAPON',action:'weapon'};return null}
function interact(){const i=interactionNear();if(!i)return;if(i.action==='enter'){player.vehicle=i.car;i.car.occupied=true;document.getElementById('mode-label').innerHTML='DRIVING <i>•</i> '+i.car.type}else if(i.action==='exit'){player.vehicle.occupied=false;const a=i;player.vehicle=null;player.x+=45;player.y+=45;document.getElementById('mode-label').innerHTML='ON FOOT <i>•</i> THIRD-PERSON'}else if(i.action==='weapon'){weapon=(weapon+1)%weaponData.length;updateWeapon();showToast(weaponData[weapon].name+' EQUIPPED')}else if(i.action==='outfits')openPhone('wardrobe')}
function updateWeapon(){const w=weaponData[weapon];document.getElementById('weapon-name').textContent=w.name;document.getElementById('weapon-icon').textContent=w.icon;document.getElementById('weapon-key').textContent=String(weapon+1)}
function shoot(){if(!active||menuOpen||shotCooldown>0)return;const w=weaponData[weapon];shotCooldown=w.rate;let angle=player.face;if(player.vehicle)angle=player.vehicle.angle;shots.push({x:player.x+Math.cos(angle)*25,y:player.y+Math.sin(angle)*25,vx:Math.cos(angle)*w.speed,vy:Math.sin(angle)*w.speed,life:1.2,color:w.color});heat=Math.min(5,heat+1)}
function showToast(text){const t=document.getElementById('toast');t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2200)}
function openPhone(tab='phone'){
  if(menuOpen)return;
  menuOpen=true;
  const overlay=document.getElementById('overlay'),panel=document.getElementById('panel');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  let html='';
  if(tab==='wardrobe'){
    html='<h2>WARDROBE</h2>'+outfitNames.map((n,i)=>
      '<button class="menu-row outfit-row '+(i===outfit?'active':'')+'" data-outfit="'+i+'">'+
      '<i style="background:'+outfitColors[i]+'"></i>'+n+
      '<b>'+((i===outfit)?'WORN':'$120')+'</b></button>'
    ).join('');
  }else{
    html='<h2>COASTLINE PHONE</h2>'+ 
      '<button class="menu-row" data-tab="wardrobe">▣ WARDROBE <b>›</b></button>'+ 
      '<button class="menu-row" data-tab="missions">◆ ACTIVE JOBS <b>'+(missionStage===2?'CLEAR':'01')+'</b></button>'+ 
      '<button class="menu-row" data-tab="map">⌖ CITY MAP <b>›</b></button>';
  }
  panel.innerHTML=html+'<button class="close-panel">CLOSE</button>';
  panel.querySelectorAll('[data-outfit]').forEach(b=>b.onclick=()=>{
    outfit=+b.dataset.outfit;
    player.outfit=outfit;
    closeMenu();
    showToast(outfitNames[outfit]+' EQUIPPED');
  });
  panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>openPhone(b.dataset.tab));
  panel.querySelector('.close-panel').onclick=closeMenu;
}
function closeMenu(){menuOpen=false;const o=document.getElementById('overlay');o.classList.remove('open');o.setAttribute('aria-hidden','true')}
function drawMinimap(){mctx.clearRect(0,0,190,142);mctx.fillStyle='#9da78c';mctx.fillRect(0,0,190,142);mctx.strokeStyle='#c7c0a9';mctx.lineWidth=8;[45,95,145].forEach(x=>{mctx.beginPath();mctx.moveTo(x,0);mctx.lineTo(x,142);mctx.stroke()});[35,85,125].forEach(y=>{mctx.beginPath();mctx.moveTo(0,y);mctx.lineTo(190,y);mctx.stroke()});mctx.fillStyle='#31818b';mctx.beginPath();mctx.moveTo(145,0);mctx.lineTo(190,0);mctx.lineTo(190,142);mctx.lineTo(160,142);mctx.closePath();mctx.fill();mctx.fillStyle='#e9aa6d';mctx.beginPath();mctx.arc(player.x/W*190,player.y/H*142,4,0,7);mctx.fill();mctx.strokeStyle='#fff';mctx.stroke()}
function render(){drawGround();const actors=[];for(const b of buildings)actors.push({y:b.y+b.h+30,draw:()=>drawBuilding(b)});for(const t of trees)actors.push({y:t.y,draw:()=>drawTree(t)});for(const c of cars)actors.push({y:c.y+40,draw:()=>drawCar(c)});for(const n of npcs)actors.push({y:n.y,draw:()=>drawPerson(n.x,n.y,n.shirt,n.phase,false)});for(const a of animals)actors.push({y:a.y,draw:()=>drawAnimal(a)});for(const d of drones)actors.push({y:d.y,draw:()=>drawDrone(d)});if(!player.vehicle)actors.push({y:player.y,draw:()=>drawPerson(player.x,player.y,'',player.face,true)});actors.sort((a,b)=>a.y-b.y).forEach(a=>a.draw());for(const s of shots){const p=screen(s.x,s.y);ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,7);ctx.fill()}const i=interactionNear();const el=document.getElementById('interaction');if(i&&active&&!menuOpen){el.classList.add('show');document.getElementById('interaction-label').textContent=i.label}else el.classList.remove('show');drawMinimap()}
function loop(now){const dt=Math.min(.033,(now-last)/1000);last=now;update(dt);render();requestAnimationFrame(loop)}
addEventListener('keydown',e=>{const k=e.key.toLower?e.key.toLower():e.key;keys.add(k);if(k==='e'||k==='E')interact();if(k==='tab'){e.preventDefault();openPhone()}if(/[1-3]/.test(k)){weapon=+k-1;updateWeapon()}if(k===' '){e.preventDefault();shoot()}if(k==='escape')closeMenu()});
addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase())});
canvas.addEventListener('mousemove',e=>{const r=canvas.getBoundingRect?.();});
canvas.addEventListener('mousedown',shoot);
document.getElementById('start-button').onclick=()=>{document.getElementById('start-screen').classList.add('hidden');active=true;showToast('WELCOME TO SAN AMARO')};document.getElementById('phone-button').onclick=()=>openPhone();document.getElementById('phone-top').onclick=()=>openPhone();
requestAnimationFrame(loop);
})();