import { weight, kick as impulse, vertical, lateral } from './stats';
import { kit, reward } from '../profile/store';
import { battle } from '../online/battle';
import { cover, clearance, distance } from '../player/cover';
import { light, lit } from '../engine/light';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { V, world, scene, camera } from '../engine/core';
import { state as s } from '../player/controller';
import { model, view } from './model';
import { strike, plates } from '../world/range';
import { sound } from '../audio/sound';
export const arsenal = [0, 1, 2, 3, 4].map(model);
const guns = arsenal, capacity = [30, 20, 32, 5, 15], ammo = [...capacity];
const scratch = Array.from({ length: 18 }, () => new V());
const face = new V(0, 0, 1), spin = new V(13, 7, 19);
function segment(line: T.Line, a: T.Vector3, b: T.Vector3) {
    const pos = line.geometry.attributes.position;
    pos.setXYZ(0, a.x, a.y, a.z);
    pos.setXYZ(1, b.x, b.y, b.z);
    pos.needsUpdate = true;
}
const laser = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xff2414, transparent: true, opacity: .65 }));
scene.add(laser);
laser.visible = false;
let loadout = kit(0);
export const zoom = () => [1.32, 1.45, 1.48, 2, 4][loadout[0]];
export function refit() {
    guns.forEach((g, i) => g.fit(kit(i)));
    const v = loadout = kit(index);
    s.weight = weight(index, v);
}
window.addEventListener('profile', refit);
export function resetGuns() {
    ammo.splice(0, 5, ...capacity);
    cool = kick = reload = swap = flash = 0;
    holes.count = nextMark = brassBatch.count = 0;
    cases.splice(0).forEach(c => { world.removeRigidBody(c.body); });
    laser.visible = tracer.visible = false;
}
let index = 0, cool = 0, kick = 0, reload = 0, duration = 0, swap = 0, clock = 0, bloom = 0, flash = 0;
const circle = new T.CircleGeometry(.035, 10), char = new T.MeshBasicMaterial({ color: 0x211b18 });
const tracer = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffde85, transparent: true, opacity: .89, blending: T.AdditiveBlending, depthWrite: false }));
scene.add(tracer);
for (const line of [tracer, laser]) {
    line.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3).setUsage(T.DynamicDrawUsage));
    line.frustumCulled = false;
}
tracer.visible = false;
const brass = new T.CylinderGeometry(.009, .009, .036, 10), gold = new T.MeshStandardMaterial({ color: 0xd7a342, metalness: .55 });
const holes = new T.InstancedMesh(circle, char, 500), brassBatch = new T.InstancedMesh(brass, gold, 128);
const transform = new T.Object3D();
let nextMark = 0;
for (const mesh of [holes, brassBatch]) {
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
}
const cases: {
    body: R.RigidBody;
    age: number;
    vy: number;
}[] = [];
export function select(i: number) {
    if (i === index)
        return;
    index = i;
    refit();
    swap = .35;
    reload = 0;
    flash = 0;
    s.tap = false;
    sound.click();
}
export function load() {
    if (reload || ammo[index] === capacity[index])
        return;
    sound.mag(false);
    reload = duration = ammo[index] ? 1.48 : 2.02;
}
function shoot() {
    const v = loadout, p = index, g = guns[p], a = 1 - .63 * s.ads;
    ammo[p]--;
    cool = [.095, .145, .071, 1.24, .21][p];
    kick = 1;
    flash = .046;
    sound.shot(p, v[1] === 1);
    if (p === 3)
        sound.rack();
    const spread = (v[2] === 1 ? .59 : 1) * (p === 3 && s.ads > .8 ? .08 : 1) * (.005 + bloom * .009 + s.speed * .002) * a;
    const dir = scratch[7].set((Math.random() - .5) * spread, (Math.random() - .5) * spread, -1).normalize().applyQuaternion(camera.quaternion);
    const origin = g.flash.getWorldPosition(scratch[8]).applyQuaternion(camera.quaternion).add(camera.position);
    const target = scratch[9].copy(camera.position).addScaledVector(dir, distance(camera.position, dir, 110));
    const ray = target.sub(origin).normalize();
    const hit = world.castRayAndGetNormal(new R.Ray(origin, ray), 110, true, undefined, 0xffff0001);
    const end = scratch[10].copy(origin).addScaledVector(ray, hit?.toi ?? 110);
    const remote = battle.fire(origin, ray, end, p, v[1] === 1);
    if (hit && !remote) {
        if (plates.has(hit.collider.handle)) {
            const id = hit.collider.handle;
            if (!plates.get(id)?.hit && !battle.room)
                reward([...plates.keys()].indexOf(id));
            strike(id);
        }
        else if (!hit.collider.parent()) {
            transform.position.copy(end).addScaledVector(hit.normal, .004);
            transform.quaternion.setFromUnitVectors(face, scratch[11].copy(hit.normal));
            transform.updateMatrix();
            holes.setMatrixAt(nextMark, transform.matrix);
            nextMark = (nextMark + 1) % 500;
            holes.count = Math.min(500, holes.count + 1);
            holes.instanceMatrix.needsUpdate = true;
        }
    }
    segment(tracer, origin, end);
    const start = scratch[12].set(.24, -.14, -.34).applyQuaternion(camera.quaternion).add(camera.position);
    const speed = scratch[13].set(2 + Math.random(), 1.6, 1).applyQuaternion(camera.quaternion);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(start.x, start.y, start.z).setLinvel(speed.x, speed.y, speed.z).setAngvel(spin).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cylinder(.018, .009).setRestitution(.52).setCollisionGroups(0x00040001), body);
    cases.push({ body, age: 0, vy: 0 });
    s.up += impulse[p] * vertical(v) * a;
    s.side += lateral(v) * (Math.sin(ammo[p] * 1.3) * .009 + (Math.random() - .5) * .015) * a;
    bloom = Math.min(1, bloom + .38);
}
export function update(dt: number) {
    clock += dt;
    cool -= dt;
    swap = Math.max(0, swap - dt);
    flash -= dt;
    kick *= Math.exp(-18 * dt);
    bloom *= Math.exp(-4 * dt);
    if (reload) {
        const old = reload;
        reload = Math.max(0, reload - dt);
        if (old > .58 && reload <= .58)
            sound.mag(true);
        if (duration > 2 && old > .21 && reload <= .21)
            sound.rack();
        if (!reload)
            ammo[index] = capacity[index];
    }
    const g = guns[index], hip = 1 - s.ads, cycle = Math.sin(Math.PI * reload / (duration || 1));
    guns.forEach((gun, i) => gun.root.visible = i === index);
    g.root.position.set(.195 * hip - s.swayX * hip, -.111 - .102 * hip + s.swayY * hip - .15 * cycle - swap * .8 + Math.sin(clock * 11) * s.speed * .0016 * hip, -.28 + .152 * hip + kick * .065);
    g.root.rotation.set(kick * .12 * (1 - .7 * s.ads) - cycle * .35 - (s.run ? .24 : 0), .085 * hip + cycle * .38, -cycle * .75 - s.swayX);
    const tuck = clearance(index === 4, s.ads, dt, (g.length - 1) * .81 + (loadout[1] === 1 ? .17 : 0));
    g.root.position.z += .085 * tuck - .07 * cover.extension;
    g.root.rotation.x += 1.39 * tuck;
    g.root.rotation.z -= .33 * tuck;
    g.root.position.y -= .075 * tuck;
    if (lit()) {
        const offset = g.mount.getWorldPosition(scratch[0]).applyQuaternion(camera.quaternion);
        const len = offset.length(), dir = offset.normalize();
        const anchor = scratch[1].copy(camera.position).addScaledVector(dir, Math.max(0, Math.min(len, distance(camera.position, dir, len + .06) - .055)));
        light(dt, anchor, tuck, distance(anchor, scratch[2].set(0, tuck * .95, -1).normalize().applyQuaternion(camera.quaternion), 8));
    }
    else
        light(dt, camera.position, 0, 0);
    g.mag.position.y = -.39 * Math.pow(cycle, 4);
    g.bolt.position.z = kick * .043 + (!ammo[index] && index === 4 ? .035 : 0);
    const v = loadout;
    const muzzle = g.flash.getWorldPosition(scratch[3]).applyQuaternion(camera.quaternion);
    const reach = muzzle.length(), axis = scratch[4].copy(muzzle).normalize();
    if (distance(camera.position, axis, reach) < reach - .005)
        cover.blocked = true;
    laser.visible = v[2] === 1 && !cover.blocked;
    if (laser.visible) {
        const a = muzzle.add(camera.position), d = camera.getWorldDirection(scratch[5]);
        segment(laser, a, scratch[6].copy(camera.position).addScaledVector(d, distance(camera.position, d, 65)));
    }
    if (!cover.blocked && !swap && !reload && cool <= 0 && (s.tap || s.fire && index < 3)) {
        if (ammo[index])
            shoot();
        else if (s.tap)
            sound.click();
        s.tap = false;
    }
    if (cover.blocked || index < 3 || cool <= 0 || reload || swap)
        s.tap = false;
    tracer.visible = flash > 0;
    g.flash.visible = tracer.visible && v[1] !== 1;
    const pulse = Math.max(0, flash / .046) ** 2;
    tracer.material.opacity = .92 * Math.sqrt(pulse);
    g.flash.rotation.z = clock * 97;
    let live = 0;
    for (let i = 0; i < cases.length; i++) {
        const c = cases[i];
        if ((c.age += dt) > 7) {
            world.removeRigidBody(c.body);
            continue;
        }
        const v = c.body.linvel().y;
        if (c.vy < -1 && v > 0)
            sound.shell();
        c.vy = v;
        transform.position.copy(c.body.translation());
        transform.quaternion.copy(c.body.rotation());
        transform.updateMatrix();
        brassBatch.setMatrixAt(live, transform.matrix);
        cases[live++] = c;
    }
    cases.length = brassBatch.count = live;
    if (live)
        brassBatch.instanceMatrix.needsUpdate = true;
    view.aspect = camera.aspect;
    view.updateProjectionMatrix();
}
export const status = () => weaponState;
const weaponState = { get busy() { return !!(reload || swap); }, get ammo() { return ammo[index]; }, get max() { return capacity[index]; }, get index() { return index; }, get gap() { return 5 + s.speed * 2 + bloom * 19; }, get reload() { return reload; } };
