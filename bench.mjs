import fs from 'node:fs'
import ts from 'typescript'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
await R.init()
let world=new R.World({x:0,y:-16,z:0})
const camera=new T.PerspectiveCamera(),scene=new T.Scene()
const deps={three:T,'@dimforge/rapier3d-compat':{default:R},'../audio/sound':{sound:{room(){},step(){},slide(){}}},'three/addons/utils/BufferGeometryUtils.js':await import('three/addons/utils/BufferGeometryUtils.js')}
function run(name){
 const src=fs.readFileSync('src/'+name+'.ts','utf8')
 const code=ts.transpile(src,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022})
 const exports={}
 new Function('require','exports',code)(key=>deps[key],exports)
 return exports
}
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
globalThis.OffscreenCanvas=class{getContext(){return {canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}}}
const pool=new Map(),cube=new T.BoxGeometry()
deps['../engine/core']={world,camera,scene,V:T.Vector3,damp:T.MathUtils.damp,replaceWorld(){world.free();world=new R.World({x:0,y:-16,z:0});deps['../engine/core'].world=world},box(parent,x,y,z,w,h,d,c){
 if(!pool.has(c))pool.set(c,new T.MeshStandardMaterial())
 const m=new T.Mesh(cube,pool.get(c));m.userData.sharedBox=true;m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}}
deps['./materials']=run('world/materials')
deps['./materials'].textureSize(256)
deps['./ruins']=run('world/ruins')
deps['./range']=run('world/range')
deps['./cover']=run('player/cover')
const maps=run('world/arenas')
const player=run('player/controller')
for(const id of [0,1,2]){
 maps.switchArena(id)
 const move=player.controller()
 player.teleport(...maps.starts[id][0])
 let meshes=0
 scene.traverse(m=>{if(m.isMesh)meshes++})
 const samples=[]
 world.timestep=1/90
 for(let i=0;i<1350;i++){
 if(i%80===0){player.keys.clear();player.keys.add(i%160?'KeyA':'KeyD')}
 const t=performance.now()
 move(1/90,false);world.step()
 if(i>=150)samples.push(performance.now()-t)
 }
 samples.sort((a,b)=>a-b)
 console.log({id,meshes,colliders:world.colliders.len(),stepMedianMs:samples[600].toFixed(3),stepP95Ms:samples[1140].toFixed(3)})
}
