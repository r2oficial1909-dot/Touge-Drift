const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('game.js','utf8');
const code = source.slice(source.indexOf('function peerNameplate('), source.indexOf('class _D {')) + '\nthis.FreeRoamPeers = FreeRoamPeers; this.multiplayerContact = multiplayerContact;';
let time = 1000, disposed = 0;
class Vector {
  constructor(){this.v=[0,0,0];}
  get x(){return this.v[0]} get y(){return this.v[1]} get z(){return this.v[2]}
  set(...v){this.v=v; return this;}
  fromArray(a){this.v=[...a];return this;}
  toArray(){return this.v;}
  clone(){return new this.constructor().fromArray(this.v);}
  normalize(){return this;}
  lerp(v){this.v=[...v.v];return this;}
  slerp(v){return this.lerp(v);}
  distanceToSquared(v){return this.v.reduce((sum,n,i)=>sum+(n-v.v[i])**2,0);}
}
class Group {
 constructor(){this.position=new Vector();this.quaternion=new Vector().fromArray([0,0,0,1]);this.children=[];}
 add(o){this.children.push(o);}
 traverse(fn){fn(this);this.children.forEach(fn);}
}
const cars=[];
function RM(){ const material={opacity:1}, group=new Group(), mesh={isMesh:true,material};group.add(mesh); const car={group,material, shadows:{group:{}},body:{}, brakeLight:{},setLamps(){}}; cars.push(car);return car; }
class Texture {constructor(canvas){this.canvas=canvas;}}
class Sprite {constructor(material){this.material=material;this.position=new Vector();this.scale=new Vector();}}
class Material {constructor(options){Object.assign(this,options);}}
class Socket {
 static OPEN=1; constructor(){this.readyState=1;this.bufferedAmount=0;this.sent=[];Socket.last=this;}
 send(data){this.sent.push(JSON.parse(data));}
 close(){this.readyState=3; this.onclose?.();}
 receive(data){this.onmessage({data:JSON.stringify(data)});}
}
const ctx = {clearRect(){},fillRect(){},fillText(s){this.text=s;}};
class Element {
 constructor(){this.children=[];this.listeners={};this.value='';}
 setAttribute(){} addEventListener(type,fn){this.listeners[type]=fn;} append(...nodes){this.children.push(...nodes);} appendChild(node){this.children.push(node);} remove(){this.removed=true;} get firstChild(){return this.children[0];}
}
const document={createElement(type){ if(type==='canvas') return {getContext(){return ctx;}}; return new Element(); }};
const sandbox={cleanAvatar:value=>({skin:value?.skin||0,hair:0,shirt:0,style:0,eyes:0,mouth:0,glasses:0}),AVATAR_COLORS:{skin:['#fff'],hair:['#111'],shirt:['#080']},document,window:{TOUGE_MULTIPLAYER_URL:'ws://relay',matchMedia:()=>({matches:false})},WebSocket:Socket,performance:{now:()=>time},Hn:Texture,cA:Sprite,lA:Material,un:'srgb',RM,k:Vector,kl:{},Ra:{panda:'#fff',red:'#f00'},isCustomColor:value=>/^#[0-9a-f]{6}$/i.test(value),Se:{halfWidth:1.025,halfLength:2.13},Nf:()=>({}),Mi:{clamp:(v,a,b)=>Math.max(a,Math.min(b,v))},CM:()=>disposed++,applyLivery:(car,settings)=>car.paint=settings.paint,setTimeout:()=>1,clearTimeout(){},console};
vm.runInNewContext(code,sandbox);
const host={children:[],appendChild(node){this.children.push(node);}}, scene={children:[],add(o){this.children.push(o)},remove(o){this.children=this.children.filter(x=>x!==o)}};
const local=RM();local.group.position.set(10,0,2);
const engine={host,scene,activeTrackId:'akina',car:local,settings:{pilotName:'Takumi',paint:'panda'},controls:{},night:false,x:10,y:0,z:2,yaw:0,vx:0,vz:0,collisionCooldown:0,audio:{impact(){}}};
const peers=new sandbox.FreeRoamPeers(engine), socket=Socket.last; socket.onopen(); peers.update(1000,.016);
assert.equal(socket.sent[1].name,'Takumi'); assert.equal(socket.sent[1].paint,'panda');
socket.receive({type:'state',id:'peer-1',name:'Rin',paint:'red',p:[15,0,3],q:[0,0,0,1]});
assert.equal(scene.children.length,1); assert.equal(peers.peers.get('peer-1').name,'Rin'); assert.equal(ctx.text,'Rin');
assert.equal(peers.peers.get('peer-1').label.sprite.position.y,3.25); assert.equal(peers.peers.get('peer-1').label.sprite.material.sizeAttenuation,true);
assert.deepEqual(JSON.parse(JSON.stringify(peers.markers())),[{id:'peer-1',name:'Rin',x:15,z:3}]);
assert.equal(cars[1].material.opacity,.78); assert.equal(cars[1].material.transparent,true); assert.equal(cars[1].shadows.group.visible,false); assert.equal(cars[1].paint,'red');
socket.receive({type:'chat',id:'peer-1',name:'Rin',text:'<img src=x>'}); assert.equal(peers.chatLog.children[0].children[1].textContent,'<img src=x>');
socket.receive({type:'state',id:'peer-1',name:'Kai',p:[16,0,3],q:[0,0,0,1]}); assert.equal(ctx.text,'Kai');
socket.receive({type:'state',id:'invalid',p:[0,0,0],q:[0,0,0,0]}); assert.equal(scene.children.length,1);
const contact = sandbox.multiplayerContact({x:0,y:0,z:0,yaw:0}, {x:1.5,y:0,z:0,yaw:0});
assert.ok(contact && contact.depth > 0 && contact.nx < 0);
assert.equal(sandbox.multiplayerContact({x:0,y:0,z:0,yaw:0}, {x:10,y:0,z:0,yaw:0}),null);
assert.equal(sandbox.multiplayerContact({x:0,y:0,z:0,yaw:0}, {x:1,y:4,z:0,yaw:0}),null);
const peer = peers.peers.get('peer-1'); peer.position.fromArray([11.5,0,2]); peer.collisionArmed=true;
engine.vx=8; const before=engine.x; engine.settings.multiplayerCollisions=false; peers.resolveCollisions(); assert.equal(engine.x,before); engine.settings.multiplayerCollisions=true; peer.collisions=false; peers.resolveCollisions(); assert.equal(engine.x,before); peer.collisions=true; peers.resolveCollisions(); assert.ok(engine.x < before); assert.ok(engine.vx < 8);
time=7001; peers.update(time,.016); assert.equal(scene.children.length,0); assert.equal(disposed,1);
socket.receive({type:'state',id:'peer-2',p:[2,0,3],q:[0,0,0,1]}); socket.receive({type:'leave',id:'peer-2'}); assert.equal(scene.children.length,0);
// The new casual modes award speed without drift, and angle only during drift.
const contender={position:new Vector().fromArray([0,0,0]),yaw:0,name:'Rin'};
peers.peers.set('duelist',contender); engine.stats={speed:90,driftAngle:40,drifting:false};
for (const mode of ['speed','angle']) {
  peers.duel={peer:'duelist',mode,host:true,phase:'running',startAt:Date.now()-1000,score:0};
  peers.updateDuel(.1);
  assert.equal(peers.duel.score,mode==='speed'?3:0);
  if(mode==='angle') {engine.stats.drifting=true; peers.updateDuel(.1); assert.equal(peers.duel.score,4);}
}
peers.duel=null; peers.peers.delete('duelist');
peers.dispose(); assert.equal(host.children[0].removed,true);
socket.receive({type:'state',id:'late',p:[2,0,3],q:[0,0,0,1]}); assert.equal(scene.children.length,0);
console.log('free roam replicas: ok');
