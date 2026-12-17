import { weight, kick as impulse, vertical, lateral } from './stats';
import { kit, reward } from '../profile/store';
import { battle } from '../online/battle';
import { cover, clearance, distance } from '../player/cover';
import { light } from '../engine/light';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { V, world, scene, camera } from '../engine/core';
import { state as s } from '../player/controller';
import { model, view } from './model';
import { strike, plates } from '../world/range';
import { sound } from '../audio/sound';
export const arsenal = [0, 1, 2, 3, 4].map(model);
const guns = arsenal, capacity = [30, 20, 32, 5, 15], ammo = [...capacity];
const laser = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xff2414, transparent: true, opacity: .65 }));
scene.add(laser);
laser.visible = false;
export const zoom = () => [1.32, 1.45, 1.48, 2, 4][kit(index)[0]];
export function refit() {
    guns.forEach((g, i) => g.fit(kit(i)));
    const v = kit(index);
    s.weight = weight(index, v);
}
window.addEventListener('profile', refit);
export function resetGuns() {
    ammo.splice(0, 5, ...capacity);
    cool = kick = reload = swap = flash = 0;
    holes.splice(0).forEach(m => m.removeFromParent());
    cases.splice(0).forEach(c => { world.removeRigidBody(c.body); c.m.removeFromParent(); });
    laser.visible = tracer.visible = false;
    blast.intensity = spark.intensity = 0;
}
let index = 0, cool = 0, kick = 0, reload = 0, duration = 0, swap = 0, clock = 0, bloom = 0, flash = 0;
const holes: T.Mesh[] = [], circle = new T.CircleGeometry(.035, 10), char = new T.MeshBasicMaterial({ color: 0x211b18 });
const tracer = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffde85, transparent: true, opacity: .89, blending: T.AdditiveBlending, depthWrite: false }));
const blast = new T.PointLight(0xffb057, 0, 4.5);
const spark = new T.PointLight(0xffd38b, 0, 1.8);
scene.add(tracer, blast, spark);
tracer.visible = false;
const brass = new T.CylinderGeometry(.009, .009, .036, 10), gold = new T.MeshStandardMaterial({ color: 0xd7a342, metalness: .55 });
const cases: {
    body: R.RigidBody;
    m: T.Mesh;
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
    const v = kit(index), p = index, g = guns[p], a = 1 - .63 * s.ads;
    ammo[p]--;
    cool = [.095, .145, .071, 1.24, .21][p];
    kick = 1;
    flash = .046;
    sound.shot(p, v[1] === 1);
    if (p === 3)
        sound.rack();
    const spread = (v[2] === 1 ? .59 : 1) * (p === 3 && s.ads > .8 ? .08 : 1) * (.005 + bloom * .009 + s.speed * .002) * a;
    const dir = new V((Math.random() - .5) * spread, (Math.random() - .5) * spread, -1).normalize().applyQuaternion(camera.quaternion);
    const origin = g.flash.getWorldPosition(new V()).applyQuaternion(camera.quaternion).add(camera.position);
    const target = camera.position.clone().addScaledVector(dir, distance(camera.position, dir, 110));
    const ray = target.sub(origin).normalize();
    const hit = world.castRayAndGetNormal(new R.Ray(origin, ray), 110, true, undefined, 0xffff0001);
    const end = origin.clone().addScaledVector(ray, hit?.toi ?? 110);
    const remote = battle.fire(origin, ray, end, p, v[1] === 1);
    if (hit && !remote) {
        if (plates.has(hit.collider.handle)) {
            const id = hit.collider.handle;
            if (!plates.get(id)?.hit && !battle.room)
                reward([...plates.keys()].indexOf(id));
            strike(id);
        }
        else if (!hit.collider.parent()) {
            const mark = new T.Mesh(circle, char);
            mark.position.copy(end).addScaledVector(hit.normal, .004);
            mark.quaternion.setFromUnitVectors(new V(0, 0, 1), new V().copy(hit.normal));
            scene.add(mark);
            holes.push(mark);
            if (holes.length > 500)
                holes.shift()!.removeFromParent();
        }
    }
    blast.position.copy(origin);
    spark.position.copy(end).addScaledVector(ray, -.12);
    tracer.geometry.dispose();
    tracer.geometry = new T.BufferGeometry().setFromPoints([origin, end]);
    const start = new V(.24, -.14, -.34).applyQuaternion(camera.quaternion).add(camera.position);
    const speed = new V(2 + Math.random(), 1.6, 1).applyQuaternion(camera.quaternion);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(start.x, start.y, start.z).setLinvel(speed.x, speed.y, speed.z).setAngvel(new V(13, 7, 19)).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cylinder(.018, .009).setRestitution(.52).setCollisionGroups(0x00040001), body);
    const m = new T.Mesh(brass, gold);
    scene.add(m);
    cases.push({ m, body, age: 0, vy: 0 });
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
    const tuck = clearance(index === 4, s.ads, dt, (g.length - 1) * .81 + (kit(index)[1] === 1 ? .17 : 0));
    g.root.position.z += .085 * tuck - .07 * cover.extension;
    g.root.rotation.x += 1.39 * tuck;
    g.root.rotation.z -= .33 * tuck;
    g.root.position.y -= .075 * tuck;
    const offset = g.mount.getWorldPosition(new V()).applyQuaternion(camera.quaternion);
    const len = offset.length(), dir = offset.normalize();
    const anchor = camera.position.clone().addScaledVector(dir, Math.max(0, Math.min(len, distance(camera.position, dir, len + .06) - .055)));
    light(dt, anchor, tuck, distance(anchor, new V(0, tuck * .95, -1).normalize().applyQuaternion(camera.quaternion), 8));
    g.mag.position.y = -.39 * Math.pow(cycle, 4);
    g.bolt.position.z = kick * .043 + (!ammo[index] && index === 4 ? .035 : 0);
    const v = kit(index);
    const muzzle = g.flash.getWorldPosition(new V()).applyQuaternion(camera.quaternion);
    const reach = muzzle.length(), axis = muzzle.clone().normalize();
    if (distance(camera.position, axis, reach) < reach - .005)
        cover.blocked = true;
    laser.visible = v[2] === 1 && !cover.blocked;
    if (laser.visible) {
        const a = muzzle.add(camera.position), d = camera.getWorldDirection(new V());
        laser.geometry.dispose();
        laser.geometry = new T.BufferGeometry().setFromPoints([a, camera.position.clone().addScaledVector(d, distance(camera.position, d, 65))]);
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
    blast.intensity = v[1] === 1 ? 0 : pulse * 13;
    spark.intensity = pulse * 2;
    tracer.material.opacity = .92 * Math.sqrt(pulse);
    g.flash.rotation.z = clock * 97;
    for (let i = cases.length - 1; i >= 0; i--) {
        const c = cases[i], v = c.body.linvel().y;
        if (c.vy < -1 && v > 0)
            sound.shell();
        c.vy = v;
        c.m.position.copy(c.body.translation());
        c.m.quaternion.copy(c.body.rotation());
        if ((c.age += dt) > 7) {
            world.removeRigidBody(c.body);
            c.m.removeFromParent();
            cases.splice(i, 1);
        }
    }
    view.aspect = camera.aspect;
    view.updateProjectionMatrix();
}
export const status = () => ({ busy: !!(reload || swap), ammo: ammo[index], max: capacity[index], index, gap: 5 + s.speed * 2 + bloom * 19, reload });
