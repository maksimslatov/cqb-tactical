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
let game=new R.World({x:0,y:-16,z:0})
deps['../engine/core'].world=game
deps['../engine/core'].replaceWorld=()=>{game.free();game=new R.World({x:0,y:-16,z:0});deps['../engine/core'].world=game}
deps['three/addons/utils/BufferGeometryUtils.js']=await import('three/addons/utils/BufferGeometryUtils.js')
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
 deps['./local']=run('online/local');deps['./open']=run('online/open')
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
// Quick-login fallback must not be overwritten by a late auth response.
{
 let done
 const client={auth:{signInAnonymously:async()=>({error:Error('disabled')})}}
 deps['../online/client']={db:client,rpc:async()=>{}}
 const store=run('profile/store')
 await store.login('guest')
 assert.match(store.profile.name,/^Operator_\d{4}$/)
 assert.equal(store.uid,'')
 client.auth.signInAnonymously=()=>new Promise(resolve=>done=resolve)
 await store.login('guest')
 const fallback=store.profile.name;assert.equal(store.guest,true)
 done({data:{session:{user:{id:'too-late'}}}})
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(store.uid,'');assert.equal(store.profile.name,fallback)
 client.auth.signInAnonymously=async()=>({data:{session:{user:{id:'online'}}}})
 client.from=()=>({select(){return this},eq(){return this},single:async()=>({data:{...store.profile,name:'Ghost_1001'}})})
 const immediate=store.login('guest')
 assert.match(store.profile.name,/^Operator_\d{4}$/)
 await immediate;await store.linked()
 assert.equal(store.uid,'online')
 console.log('guest disabled, late and successful responses passed')
}
{
 const tabs=Array.from({length:9},()=>run('online/local'))
 for(const limit of [2,8]){
 const host=tabs[0],room=await host.localEnter('',1,limit===2?'1v1':'DM','Ghost_0001')
 for(let i=1;i<limit;i++)await tabs[i].localEnter(room.code,0,'DM','Operator_'+i)
 assert.equal(host.localRooms()[0].count,limit)
 await assert.rejects(tabs[limit].localEnter(room.code,0,'DM','overflow'),/dolu/)
 await host.localEvent(room.code,'hit',tabs[1].peerId,3,0)
 assert.equal(tabs[1].snapshot(room.code).rows[1].hp,0)
 await host.localEvent(room.code,'exit')
 assert.equal(tabs[1].localRooms().length,0)
 }
 const orphan=await tabs[0].localEnter('',2,'DM','ghost')
 const now=Date.now
 try{Date.now=()=>now()+65000;await tabs[0].pruneLocal();assert.equal(tabs[0].snapshot(orphan.code),undefined)}finally{Date.now=now}
 console.log('local seats, full rooms, hit, leave and stale-room cleanup passed')
}
{
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
 const q=run('engine/quality')
 const gl={getExtension:()=>({}),getParameter:()=> 'Intel Iris Xe Graphics'}
 assert.equal(q.detect(gl),0)
 assert.equal(q.calibrate(2,25),0)
 assert.equal(q.presets[0].shadow,0)
 assert.equal(q.presets[1].ratio,1.25)
 const sizes=[256,512,256]
 const mats=deps['./materials']
 for(const size of sizes){
 mats.textureSize(size)
 const m=mats.surface('ground')
 assert.equal(!!m.bumpMap,size>256)
 assert.equal(m.map.anisotropy,1)
 }
 let released=0
 mats.surface('ground').map.addEventListener('dispose',()=>released++)
 arenas.switchArena(0,true)
 assert.equal(released,1)
 const count=game.colliders.len()
 const nodes=scene.children.length
 for(const id of [1,2,0,2,1,0])arenas.switchArena(id)
 assert.equal(game.colliders.len(),count)
 assert.equal(scene.children.length,nodes)
 console.log('GPU tiers, texture disposal, repeated map reloads passed')
}
// Lobby browser matches live presence to active database records.
{
 const ui=new Map()
 function element(){
 return {children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},insertCell(){const cell=element();this.append(cell);return cell}}
 }
 globalThis.document={getElementById:id=>{if(!ui.has(id))ui.set(id,element());return ui.get(id)},createElement:element}
 const events={}
 const records=[{host:'one',code:'ABC123',mode:'1v1',arena:1},{host:'two',code:'DEF123',mode:'DM',arena:2},{host:'gone',code:'FED001',mode:'DM',arena:2}]
 const live={one:[{roomCode:'ABC123',hostName:'Operator_0001',mapName:'Hangar 1v1',mode:'1v1',playerCount:2}],two:[{roomCode:'DEF123',hostName:'Ghost_1000',mapName:'Endüstriyel DM',mode:'DM',playerCount:2}],guest:[{roomCode:'P12345',hostName:'Operator_3333',mapName:'Antrenman',mode:'DM',playerCount:1}]}
 let denied=false
 const db={channel(){return {on(e,f,h){events[e]=h;return this},subscribe(fn){fn('SUBSCRIBED')},presenceState(){return live}}},
 from(){return {select(){return this},is(){return this},gt(){return this},limit:async()=>denied?{error:Error('RLS')}:{data:records}}}}
 deps['../online/client']={db}
 deps['../online/battle']={battle:{room:null}}
 deps['../online/local']=run('online/local')
 deps['../profile/store']={uid:'third'}
 const {directory,browser}=run('ui/directory')
 globalThis.window=new EventTarget();window.setTimeout=setTimeout
 const interval=globalThis.setInterval;globalThis.setInterval=()=>0
 let joined=''
 directory(code=>joined=code);browser(true)
 globalThis.setInterval=interval
 await new Promise(resolve=>setTimeout(resolve,10))
 const rooms=document.getElementById('rooms')
 assert.equal(rooms.children.length,4)
 assert.ok(rooms.children[0].children[0].children[0].disabled)
 const cells=rooms.children[1].children
 assert.deepEqual(cells.slice(1).map(x=>x.textContent),['DEF123','Ghost_1000','Endüstriyel DM','DM','2/8'])
 cells[0].children[0].onclick();assert.equal(joined,'DEF123')
 delete live.two;events.presence();await new Promise(resolve=>setTimeout(resolve,180))
 assert.equal(rooms.children.length,4) // DB-only room remains visible when presence goes away
 records.splice(1)
 await document.getElementById('list').onclick()
 await new Promise(resolve=>setTimeout(resolve,0))
 assert.equal(rooms.children.length,2)
 denied=true;events.presence();await new Promise(resolve=>setTimeout(resolve,160))
 assert.equal(rooms.children[1].children[1].textContent,'P12345')
 console.log('live lobby table, join action, full and ghost rooms passed')
}
// Independent browser clients, no Auth or Postgres: only Realtime broadcast works.
{
 const feeds=new Set()
 const network={
 channel(topic){
 const events={}
 const feed={topic,events,on(_,filter,callback){events[filter.event]=callback;return this},
 subscribe(cb){feeds.add(feed);queueMicrotask(()=>cb('SUBSCRIBED'))},
 async send({event,payload}){for(const other of feeds)if(other!==feed&&other.topic===topic){
 const copy=structuredClone(payload)
 queueMicrotask(()=>other.events[event]?.({payload:copy}))
 }return 'ok'}}
 return feed
 },
 async removeChannel(feed){feeds.delete(feed)}
 }
 function browser(){
 deps['./client']={db:network}
 deps['./local']=run('online/local')
 return run('online/open')
 }
 const noop=()=>{}
 const host=await browser().openRoom('',2,'1v1','Operator_1111',noop,noop,noop)
 const code=host.snapshot().code
 assert.match(code,/^P[A-Z0-9]{5}$/)
 const visitor=await browser().openRoom(code,0,'DM','Operator_2222',noop,noop,noop)
 assert.equal(visitor.snapshot().arena,2)
 assert.equal(host.snapshot().rows.length,2)
 await assert.rejects(browser().openRoom(code,0,'DM','Overflow',noop,noop,noop),/dolu/)
 visitor.hit(host.snapshot().host,3,0)
 await new Promise(resolve=>setTimeout(resolve,5))
 assert.equal(host.snapshot().rows[0].hp,0)
 assert.equal(visitor.snapshot().rows[1].kills,1)
 visitor.transport.close()
 await new Promise(resolve=>setTimeout(resolve,5))
 assert.equal(host.snapshot().rows.length,1)
 host.transport.close()
 await new Promise(resolve=>setTimeout(resolve,5))
 assert.equal(feeds.size,0)
 console.log('guest broadcast: cross-client join, capacity, hit and disconnect passed')
}
// The fast button must capture the input before opening the lobby, even if auth never resolves.
{
 const dom=new Map(),pages=Array.from({length:7},()=>({hidden:true}))
 function elem(){return Object.assign(new EventTarget(),{value:'',selectedIndex:0,children:[],classList:{toggle(){}},add(){},append(...children){this.children.push(...children)},replaceChildren(){},click(){return this.onclick?.()}})}
 function el(k){if(!dom.has(k))dom.set(k,elem());return dom.get(k)}
 globalThis.window=new EventTarget()
 globalThis.document=Object.assign(new EventTarget(),{createElement:elem,getElementById:el,querySelectorAll:()=>pages})
 globalThis.Option=class{}
 deps['../online/client']={db:{auth:{signInAnonymously:()=>new Promise(()=>{})}}}
 deps['../profile/store']=run('profile/store')
 deps['./directory']={browser(){},directory(){}}
 deps['./workshop']={workshop(){}}
 let entered='',spawned=false
 deps['../online/battle']={battle:{room:null,join:async code=>{entered=code;assert.equal(menu.intent.pendingRoomCode,code)}}}
 const menu=run('ui/menu')
 window.addEventListener('joined',()=>spawned=true)
 menu.menu()
 await el('guest').click()
 assert.match(deps['../profile/store'].profile.name,/^Operator_\d{4}$/)
 assert.equal(pages[0].hidden,false)
 el('code').value='pabc12'
 await el('fast').click()
 await new Promise(resolve=>setTimeout(resolve,5))
 assert.equal(entered,'PABC12');assert.ok(spawned)
 assert.equal(menu.intent.pendingRoomCode,'')
 deps['../online/battle'].battle.join=async()=>{throw Error('offline')}
 el('code').value='PABC13'
 await el('join').click()
 document.dispatchEvent(new Event('pointerlockchange'))
 assert.equal(menu.intent.pendingRoomCode,'PABC13')
 assert.equal(pages[0].hidden,false)
 console.log('pending code, immediate guest, scene event and failure routing passed')
}
// Exercise the actual update loop with Rapier and Three, without a WebGL context.
{
 const blaster=run('weapons/model')
 const sound={shot(){},click(){},shell(){},rack(){},mag(){}}
 deps['./model']=blaster
 deps['./stats']=run('weapons/stats')
 deps['../audio/sound']={sound}
 deps['../world/range']=deps['./range']
 deps['../online/battle']={battle:{room:null,fire:()=>false}}
 deps['../profile/store']={kit:()=>[0,0,1,0,0,0,0,0],reward(){}}
 deps['../engine/light']={light(){},lit:()=>true}
 const sim=run('weapons/system')
 const s=player.state
 camera.position.set(0,1.55,-14);camera.rotation.set(0,0,0)
 Object.assign(s,{speed:0,ads:0,swayX:0,swayY:0,fire:true,tap:true,run:false})
 sim.refit()
 const n=scene.children.length
 for(let i=0;i<100;i++){sim.update(1/60);game.step()}
 assert.ok(sim.status().ammo<30)
 assert.equal(scene.children.length,n)
 sim.resetGuns()
 assert.equal(sim.status().ammo,30)
 console.log('pooled laser, continuous fire, casing and decal batches passed')
}
