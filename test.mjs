import R from '@dimforge/rapier3d-compat'
import assert from 'node:assert/strict'
await R.init()
const w=new R.World({x:0,y:-16,z:0})
w.createCollider(R.ColliderDesc.cuboid(20,.2,20).setTranslation(0,-.2,0))
w.createCollider(R.ColliderDesc.cuboid(.06,.28,.06).setTranslation(0,.28,-10))
const c=w.createCollider(R.ColliderDesc.capsule(.61,.29).setTranslation(0,.95,0))
c.setCollisionGroups(0x0002ffff)
const b=w.createRigidBody(R.RigidBodyDesc.dynamic().lockTranslations().lockRotations().setTranslation(0,1.15,-10))
const plate=w.createCollider(R.ColliderDesc.cuboid(.39,.58,.05),b)
w.step()
const origin=b.translation(),rotation=b.rotation(),zero={x:0,y:0,z:0}
for(let n=0;n<2;n++){
 assert.equal(w.castRayAndGetNormal(new R.Ray({x:0,y:1.6,z:0},{x:0,y:0,z:-1}),110,true,undefined,0xffff0001)?.collider.handle,plate.handle)
 b.lockTranslations(false,true);b.lockRotations(false,true);b.setAngvel({x:-4,y:0,z:0},true)
 for(let i=0;i<120;i++)w.step()
 console.log('plate height',b.translation().y)
 assert.ok(b.translation().y<.7)
 b.setLinvel(zero,true);b.setAngvel(zero,true);b.lockTranslations(true,true);b.lockRotations(true,true)
 b.setTranslation(origin,true);b.setRotation(rotation,true)
 for(let i=0;i<60;i++)w.step()
 assert.deepEqual(b.translation(),origin)
}
