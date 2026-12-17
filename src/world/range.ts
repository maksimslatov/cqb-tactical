import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { box, scene, world, V } from '../engine/core';
import { sound } from '../audio/sound';
const concrete = 0xb8b5ac, steel = 0x334149, orange = 0xe4772c;
import { block, ruins } from './ruins';
function sign(x: number, y: number, z: number, w: number, text: string) {
    const a = document.createElement('canvas');
    a.width = 512;
    a.height = 128;
    const g = a.getContext('2d')!;
    g.fillStyle = '#18272c';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#ffb246';
    g.fillRect(0, 0, 15, 128);
    g.font = 'bold 86px Arial';
    g.textAlign = 'center';
    g.fillText(text, 256, 96);
    const map = new T.CanvasTexture(a);
    map.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    scene.add(m);
}
type Plate = {
    body: R.RigidBody;
    mesh: T.Group;
    origin: T.Vector3;
    hit: boolean;
    index: number;
};
export const plates = new Map<number, Plate>();
export let hits = 0;
export function strike(id: number) {
    const p = plates.get(id);
    if (!p || p.hit)
        return;
    p.hit = true;
    hits++;
    sound.ping();
    p.body.lockTranslations(false, true);
    p.body.lockRotations(false, true);
    p.body.setAngvel(new V(-4, 0, 0), true);
}
const instances: T.InstancedMesh[] = [];
const tempMatrix = new T.Matrix4();
function updatePlate(p: Plate) {
    p.mesh.updateMatrix();
    for (let i = 0; i < instances.length; i++) {
        const m = instances[i];
        m.setMatrixAt(p.index, tempMatrix.multiplyMatrices(p.mesh.matrix, p.mesh.children[i].matrix));
        m.instanceMatrix.needsUpdate = true;
    }
}
export function releaseInstances() {
    for (const m of instances) {
        m.removeFromParent();
        m.dispose();
    }
    instances.length = 0;
}
export function reset() {
    hits = 0;
    for (const p of plates.values()) {
        p.hit = false;
        p.body.setLinvel(new V(), true);
        p.body.setAngvel(new V(), true);
        p.body.lockTranslations(true, true);
        p.body.lockRotations(true, true);
        p.body.setTranslation(p.origin, true);
        p.body.setRotation(new T.Quaternion(), true);
        p.mesh.position.copy(p.origin);
        p.mesh.quaternion.identity();
        updatePlate(p);
    }
}
export function sync() {
    for (const p of plates.values()) {
        if (!p.hit || p.body.isSleeping())
            continue;
        p.mesh.position.copy(p.body.translation());
        p.mesh.quaternion.copy(p.body.rotation());
        updatePlate(p);
    }
}
export function build() {
    block(0, -.2, -18, 90, .4, 110, 0xa89a80);
    ruins();
    block(0, -.09, 9, 18, .2, 14, 0x898f8f);
    for (const x of [-8, 8]) {
        block(x, 3, 9, .25, 6, 12, steel);
        block(x * 1.7, 1.5, -27, .5, 3, 58);
    }
    block(0, 2, -56, 28, 4, .6, steel);
    for (const y of [0, 3]) {
        for (const z of [3, 15]) {
            for (const x of [-7, -2, 2, 7])
                block(x, y + 1.5, z, 2, 3, .25);
            for (const x of [-4.5, 4.5]) {
                block(x, y + .49, z, 3, .98, .25, steel);
                block(x, y + 2.68, z, 3, .64, .25);
            }
            block(0, y + 2.68, z, 2, .64, .25, orange);
        }
        for (const z of [5, 11.5])
            block(2, y + 1.5, z, .2, 3, z === 5 ? 4 : 5);
        for (const x of [3, 7])
            block(x, y + 1.5, 9, 2, 3, .2, steel);
        block(5, y + 2.7, 9, 2, .6, .2, orange);
        block(-2, y + .52, 8, 3, 1.04, .6, steel);
        block(5, y + .51, 6, 2, 1.02, .7, 0x987652);
    }
    block(1.5, 2.9, 9, 13, .2, 12);
    for (const z of [4.5, 13.5])
        block(-6.5, 2.9, z, 3, .2, 3);
    for (let i = 0; i < 16; i++) {
        const h = (i + 1) * 3 / 16;
        block(-6.5, h / 2, 11.8125 - i * .375, 2.8, h, .375, 0x838889);
        box(scene, -6.5, h + .003, 11.97 - i * .375, 2.78, .006, .05, orange);
    }
    block(-4.96, 4, 7.25, .09, .1, 2.5, orange);
    block(-4.96, 4, 11, .09, .1, 2, orange);
    for (let i = 0; i <= 12; i++)
        if (i < 6 || i > 7)
            block(-4.96, 3.5, 6 + i * .5, .06, 1, .06, steel);
    for (const x of [-6, 6])
        block(x, .52, 1, 3, 1.04, .7, steel);
    sign(0, 2.65, 15.14, 1.9, 'CQB 07');
    for (const d of [10, 25, 50]) {
        sign(0, 2.6, -d, 3, d + ' m');
        block(0, 1.48, -d - .11, .11, 2.96, .11, steel);
        for (const x of [-9, -5, -2, 2, 5, 9]) {
            block(x, .28, -d, .12, .56, .12, steel);
            block(x, .035, -d, .78, .07, .42, steel);
            const origin = new V(x, 1.15, -d), mesh = new T.Group();
            mesh.position.copy(origin);
            box(mesh, 0, 0, 0, .78, 1.16, .1, 0xf5efe3);
            box(mesh, 0, .09, .054, .43, .53, .01, orange);
            box(mesh, 0, .1, .062, .22, .28, .01, steel);
            const body = world.createRigidBody(R.RigidBodyDesc.dynamic().lockTranslations().lockRotations().setTranslation(x, origin.y, -d));
            const col = world.createCollider(R.ColliderDesc.cuboid(.39, .58, .05).setRestitution(.18), body);
            for (const child of mesh.children)
                child.updateMatrix();
            if (!instances.length)
                for (const child of mesh.children) {
                    const part = child as T.Mesh;
                    const m = new T.InstancedMesh(part.geometry, part.material, 18);
                    m.castShadow = m.receiveShadow = true;
                    m.frustumCulled = false;
                    m.userData.sharedBox = true;
                    scene.add(m);
                    instances.push(m);
                }
            const plate = { body, mesh, origin, hit: false, index: plates.size };
            plates.set(col.handle, plate);
            updatePlate(plate);
        }
    }
}
