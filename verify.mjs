import ts from 'typescript'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
await R.init()
const world=new R.World({x:0,y:-16,z:0}),camera=new T.PerspectiveCamera(),scene=new T.Scene()
const deps={three:T,'@dimforge/rapier3d-compat':{default:R},'../audio/sound':{sound:{room(){},step(){},ping(){}}}}
function run(name){
 const src=fs.readFileSync('src/'+name+'.ts','utf8')
 const code=ts.transpile(src,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022})
 const exports={}
 new Function('require','exports',code)(key=>deps[key],exports)
 return exports
}
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
globalThis.OffscreenCanvas=class{getContext(){return {canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}}}
deps['../engine/core']={world,camera,scene,V:T.Vector3,damp:T.MathUtils.damp,box(parent,x,y,z,w,h,d){
 const m=new T.Mesh(new T.BoxGeometry());m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}}
deps['./materials']=run('world/materials')
deps['./ruins']=run('world/ruins')
const range=run('world/range')
range.build();world.step()
assert.equal(range.plates.size,18)
const cover=deps['./cover']=run('player/cover')
const f=new T.Vector3(0,0,-1),r=new T.Vector3(1,0,0)
function peek(x,y,z){
 for(let i=0;i<60;i++){
 camera.position.set(x,y,z)
 cover.peek(f,r,0,true,1/90)
 cover.clearance(false,1,1/90)
 }
 console.log(camera.position.toArray(),cover.cover)
}
peek(-2,.84,8.85)
assert.ok(cover.cover.lift>.28&&!cover.cover.blocked)
peek(-2,1.5,3.7)
assert.ok(cover.cover.blocked)
peek(-1.22,1.5,3.7)
assert.ok(cover.cover.side>.4&&!cover.cover.blocked)
const player=run('player/controller'),move=player.controller()
world.timestep=1/90
for(let i=0;i<120;i++){move(1/90,false);world.step()}
console.log('spawn',camera.position.toArray(),'colliders',world.colliders.len())
assert.ok(camera.position.y>1.4&&camera.position.y<1.7)
const html=fs.readFileSync('Saha07.html','utf8')
assert.ok(!/<script[^>]+src=|from\s*["'`]https?:|import\s*\(/.test(html))
player.keys.add('KeyW')
for(let i=0;i<420;i++){move(1/90,false);world.step()}
console.log('exit',camera.position.toArray())
assert.ok(camera.position.z<3)
const stair=world.createCollider(R.ColliderDesc.capsule(.61,.29).setTranslation(-6.5,.93,13))
const k=world.createCharacterController(.015)
k.enableAutostep(.28,.18,false);k.enableSnapToGround(.32)
for(let i=0;i<246;i++){
 world.step()
 k.computeColliderMovement(stair,{x:0,y:-.004,z:-.04})
 const p=stair.translation(),d=k.computedMovement()
 stair.setTranslation({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z})
}
console.log('upper floor',stair.translation())
assert.ok(stair.translation().y>3.85)
// Exercise the actual arena switcher on a clean physics world.
const game=new R.World({x:0,y:-16,z:0})
deps['../engine/core'].world=game
deps['./ruins']=run('world/ruins')
deps['./range']=run('world/range')
const arenas=run('world/arenas')
for(const n of [0,1,2,0]){
 arenas.switchArena(n)
 for(const [x,z] of arenas.starts[n]){
 const p={x,y:1.02,z}
 assert.ok(game.castRay(new R.Ray(p,{x:0,y:-1,z:0}),1.3,true),'missing ground')
 const col=game.intersectionWithShape(p,{x:0,y:0,z:0,w:1},new R.Capsule(.58,.28))
 assert.ok(!col,'blocked spawn '+[n,x,z])
 }
 console.log('arena',n,'spawn checks passed')
}
// Non-extractable key storage and browser storage are simulated, Web Crypto is real.
function storage(){
 const map=new Map()
 return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
globalThis.sessionStorage=storage()
globalThis.localStorage=storage()
const keys=new Map()
function request(result){
 const req={result}
 queueMicrotask(()=>req.onsuccess())
 return req
}
globalThis.indexedDB={open:()=>request({close(){},transaction:()=>({objectStore:()=>({get:k=>request(keys.get(k)),put:(v,k)=>keys.set(k,v)})})})}
const vault=run('profile/vault')
await vault.saveLocal({coins:211})
assert.equal((await vault.readLocal()).value.coins,211)
const tag='saha07.v2',old=localStorage.getItem(tag)
localStorage.setItem(tag,old.replace(/^./,old[0]==='A'?'B':'A'))
assert.equal(await vault.readLocal(),undefined)
assert.equal(localStorage.getItem(tag),undefined)
localStorage.setItem(tag,old);sessionStorage.setItem(tag,String(Date.now()+10000))
assert.equal(await vault.readLocal(),undefined)
console.log('vault round trip, tamper and replay checks passed')
deps['../world/materials']=deps['./materials']
deps['./parts']=deps['../weapons/parts']=run('weapons/parts')
const {model}=run('weapons/model')
const {operator}=run('player/operator')
for(let i=0;i<5;i++){
 const gun=model(i),op=operator()
 for(let optic=0;optic<5;optic++){
 const values=[optic,optic%3,optic%3,optic%4,1,1,2,2]
 gun.fit(values);op.dress(values,i)
 assert.ok(gun.flash.position.z<0)
 }
}
console.log('weapon and operator assembly passed')
// In-memory transport test. The database, RLS and real sockets require a Supabase project.
{
 const calls=[],events={},room={code:'A012BC',arena:1,mode:'1v1',winner:null,expires:new Date(Date.now()+90000).toISOString()}
 const rows=['local','other'].map((player,seat)=>({name:player,player,seat,kills:0,deaths:0,hp:100}))
 const channel={
 on(type,filter,fn){events[filter.table||filter.event]=fn;return this},
 subscribe(cb){cb('SUBSCRIBED')},track(){},presenceState(){return {}},send(o){calls.push(o.event)}
 }
 const db={channel:()=>channel,realtime:{setAuth:async()=>{}},removeChannel(){},
 from:()=>({select(){return this},eq(){return this},order(){return {data:rows}},maybeSingle(){return {data:room}}})}
 deps['./client']={db,rpc:async(name)=>{calls.push(name);return room}}
 deps['../profile/store']={uid:'local',kit:()=>Array(8).fill(0),choices:Array(8).fill(['ok']),notify(){},refresh:async()=>{}}
 deps['../player/operator']=run('player/operator')
 deps['../player/controller']=player
 deps['../player/cover']=cover
 deps['../world/arenas']=arenas
 globalThis.window=new EventTarget()
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0
 const {battle}=run('online/battle')
 globalThis.setInterval=interval
 arenas.switchArena(1)
 await battle.join('',1,'1v1')
 assert.equal(battle.room.code,room.code)
 camera.position.set(0,1.5,4)
 events.pose({payload:{id:'other',gear:Array(8).fill(0),gun:0,x:0,y:1.5,z:0,pitch:0,yaw:0,low:false,dash:false,lean:0}})
 battle.tick(.1,0,true);scene.updateMatrixWorld(true)
 assert.ok(battle.fire(new T.Vector3(0,1.5,3),f,new T.Vector3(0,1.5,-5),0,false))
 assert.ok(calls.includes('report_hit'))
 events.hit_requests({new:{victim:'local',shooter:'other',room:room.code,life:0,path:[0,1.5,0,0,1.5,4],token:'test'}})
 assert.ok(calls.includes('confirm_hit'))
 await battle.leave()
 assert.equal(battle.room,null)
 console.log('mocked room, pose, fire, confirmation and exit passed')
}
// Upper body is independent of leg orientation, including the yaw wrap boundary.
{
 const m=operator()
 const pose={yaw:1.2,pitch:1.1,lean:.5,low:false,dash:false,speed:0}
 m.animate(pose,.03,0)
 assert.ok(m.waist.rotation.y>m.root.rotation.y)
 for(let i=0;i<90;i++)m.animate(pose,1/60,0)
 assert.equal(m.root.rotation.x,0);assert.equal(m.root.rotation.z,0)
 assert.equal(m.legs[0].rotation.x,0)
 assert.ok(m.waist.rotation.z<-.4&&m.head.rotation.x>.7)
 m.root.rotation.y=Math.PI-.01
 m.animate({...pose,yaw:-Math.PI+.01},.03,0)
 assert.ok(m.root.rotation.y>Math.PI-.01)
 m.fire();m.animate({...pose,run:true,speed:6},.03,6)
 assert.ok(m.shoulders.position.z>0)
 assert.notEqual(m.legs[0].rotation.x,m.legs[1].rotation.x)
 for(let i=0;i<90;i++)m.animate({...pose,low:true},1/60,0)
 assert.ok(m.legs[0].children[0].rotation.x< -2)
 assert.equal(m.root.scale.y,1)
 console.log('operator aim, yaw wrap, crouch and recoil passed')
}
// Run the workshop handlers with a minimal DOM and real local inventory logic.
{
 const nodes=new Map()
 const element=()=>({children:[],classList:{toggle(){}},append(e){this.children.push(e)},replaceChildren(){this.children=[]},showModal(){this.open=true},close(){this.open=false;this.onclose()}})
 const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)}
 globalThis.document={getElementById:el,createElement:element}
 deps['./vault']=vault
 deps['../online/client']={}
 const shop=deps['../profile/store']=run('profile/store')
 deps['../weapons/stats']=run('weapons/stats')
 deps['./preview']={preview(){}}
 const {workshop}=run('ui/workshop')
 for(const [page,slot] of [[1,0],[2,4]]){
 workshop(page,0)
 const balance=shop.profile.coins
 await el('items').children[1].onclick()
 assert.equal(el('purchase').open,true)
 el('cancel').onclick()
 assert.equal(shop.profile.coins,balance)
 assert.equal(shop.kit(0)[slot],0)
 await el('items').children[1].onclick()
 await Promise.all([el('buy').onclick(),el('buy').onclick()])
 assert.equal(shop.profile.coins,balance-25)
 assert.equal(shop.kit(0)[slot],1)
 await el('items').children[0].onclick()
 await el('items').children[1].onclick()
 assert.equal(shop.profile.coins,balance-25)
 }
 shop.profile.coins=0
 await el('items').children[2].onclick()
 assert.equal(el('buy').disabled,true)
 console.log('workshop cancel, double submit, equip and insufficient funds passed')
}
