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
