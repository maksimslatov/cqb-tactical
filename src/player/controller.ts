import { peek } from './cover';
import R from '@dimforge/rapier3d-compat';
import { world, camera, V, damp } from '../engine/core';
import { sound } from '../audio/sound';
export const keys = new Set<string>();
export const state = { stage: 0, feet: new V(), phase: 0, lean: 0, weight: 1, stamina: 100, dash: 0, cooldown: 0, crouch: false, yaw: 0, pitch: 0, up: 0, side: 0, swayX: 0, swayY: 0, speed: 0, ads: 0, pose: 'AYAKTA', run: false, aim: false, fire: false, tap: false };
export function look(x: number, y: number) {
    state.yaw -= x;
    state.pitch = Math.max(-1.48, Math.min(1.48, state.pitch - y));
    state.swayX += x * .13;
    state.swayY += y * .13;
}
export let teleport = (x: number, z: number) => { };
export function controller() {
    const s = state, pos = new V(-.13, .05, 13.28), vel = new V(), radius = .29;
    const temp = new V(), forward = new V(), right = new V(), motion = new V(), probe = new R.Ray(new V(), new V());
    const capsule = (h: number) => new R.Capsule(h / 2 - radius, radius);
    const col = world.createCollider(R.ColliderDesc.capsule(.61, radius).setTranslation(0, .95, 1));
    col.setCollisionGroups(0x0002ffff);
    const k = world.createCharacterController(.015);
    k.enableAutostep(.28, .18, false);
    k.enableSnapToGround(.32);
    let time = 0, lag = 0;
    let mantle = 0, height = 1.8, eye = 1.62, ground = false, vy = 0, slide = 0, phase = 0, roll = 0, wasLow = false;
    function ray(o: V3, d: V3, len: number) {
        probe.origin = o;
        probe.dir = d;
        return world.castRay(probe, len, true, undefined, undefined, col)?.toi ?? len;
    }
    let land = 0, sprint = 0, exhausted = false;
    teleport = (x, z) => {
        pos.set(x, .08, z);
        s.feet.copy(pos);
        s.speed = s.lean = s.phase = phase = 0;
        s.run = s.crouch = false;
        vel.setScalar(0);
        vy = land = slide = s.dash = s.cooldown = mantle = sprint = 0;
        s.stamina = 100;
        s.pitch = s.up = s.side = s.ads = s.swayX = s.swayY = 0;
        s.yaw = Math.atan2(x, z);
        eye = 1.59;
        height = 1.8;
        col.setShape(capsule(height));
        col.setTranslation(new V(x, .98, z));
        camera.position.set(x, eye, z);
    };
    return (dt: number, busy: boolean) => {
        const key = (name: string) => +keys.has(name);
        forward.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
        right.set(-forward.z, 0, forward.x);
        const dir = motion.copy(right).multiplyScalar(key('KeyD') - key('KeyA')).addScaledVector(forward, key('KeyW') - key('KeyS')).normalize();
        const low = !!(key('KeyC') || key('ControlLeft') || key('ControlRight'));
        if (low && !wasLow && ground && s.speed > 5) {
            slide = .78;
            sound.slide();
        }
        wasLow = low;
        slide = Math.max(0, slide - dt);
        let h = low || slide ? 1.04 : 1.8;
        if (h > height)
            world.intersectionsWithShape(temp.set(pos.x, pos.y + .91, pos.z), { x: 0, y: 0, z: 0, w: 1 }, capsule(1.8), () => { h = height; return false; }, undefined, undefined, col);
        if (height !== h) {
            height = h;
            col.setShape(capsule(h));
            col.setTranslation(temp.set(pos.x, pos.y + h / 2, pos.z));
        }
        s.crouch = height < 1.5;
        s.cooldown = Math.max(0, s.cooldown - dt);
        s.dash = Math.max(0, s.dash - dt);
        if (keys.delete('KeyX') && ground && !slide && !s.cooldown && s.stamina >= 34) {
            s.dash = .19;
            s.cooldown = 2.25;
            s.stamina -= 34;
            vel.multiplyScalar(.47).addScaledVector(dir.lengthSq() ? dir : forward, 9 / s.weight);
            sound.slide();
        }
        if (s.stamina < 3)
            exhausted = true;
        else if (s.stamina > 22)
            exhausted = false;
        s.run = !s.dash && !exhausted && !!key('ShiftLeft') && height > 1.5 && !s.aim && key('KeyW') > 0;
        sprint = damp(sprint, +s.run, 3.8, dt);
        s.stamina = Math.max(0, Math.min(100, s.stamina + dt * (s.run && s.speed > 3 ? -7 : s.cooldown > 1 ? 0 : 12)));
        s.ads = damp(s.ads, s.aim && !busy && !slide && !s.dash ? 1 : 0, 14 / s.weight, dt);
        mantle = Math.max(0, mantle - dt);
        if (mantle)
            vel.copy(forward).multiplyScalar(4);
        else if (s.dash)
            vel.multiplyScalar(Math.exp(-1.7 * dt));
        else if (slide)
            vel.multiplyScalar(Math.exp(-1.12 * dt));
        else
            vel.lerp(dir.multiplyScalar((height < 1.5 ? 1.65 : s.ads > .5 ? 2.1 : 3.65 + 3.25 * sprint) / s.weight), 1 - Math.exp(-dt * (ground ? (dir.lengthSq() ? 6 : 8) / s.weight : 1.7)));
        if (keys.delete('Space') && ground && height > 1.5) {
            const climb = ray(temp.set(pos.x, pos.y + .72, pos.z), forward, .85) < .85 && ray(temp.set(pos.x, pos.y + 1.32, pos.z), forward, .85) === .85;
            vy = climb ? 6.7 : 5.1;
            if (climb)
                mantle = .64;
        }
        vy -= 16 * dt;
        k.computeColliderMovement(col, temp.set(vel.x * dt, vy * dt, vel.z * dt));
        const move = k.computedMovement();
        pos.add(move);
        ground = k.computedGrounded();
        if (ground && vy < -3.6) {
            land = Math.min(.19, -vy * .019);
            sound.step('concrete', 6);
        }
        land = damp(land, 0, 10, dt);
        if (ground && vy < 0)
            vy = 0;
        if (vy > 0 && move.y < vy * dt * .5)
            vy = 0;
        col.setTranslation(temp.set(pos.x, pos.y + height / 2, pos.z));
        s.speed = Math.hypot(move.x, move.z) / dt;
        s.pose = s.dash ? "HAMLE" : slide ? 'KAYMA' : !ground ? 'HAVADA' : height < 1.5 ? 'ÇÖMELME' : s.run ? 'KOŞU' : 'AYAKTA';
        const prev = phase;
        if (ground && !slide)
            phase += s.speed * dt * 2.6;
        if (Math.floor(prev / Math.PI) !== Math.floor(phase / Math.PI))
            sound.step(s.stage === 1 ? (pos.y > .3 ? 'metal' : 'concrete') : s.stage === 2 ? 'rubble' : pos.x < -5 && pos.x > -8 && pos.z > 6 && pos.z < 12 ? 'metal' : (pos.z < 2 || pos.z > 13.6 && pos.y < 1) ? 'rubble' : 'concrete', s.speed, s.crouch, s.run);
        sound.room(s.stage === 1 || (s.stage === 2 ? Math.abs(Math.abs(pos.z) - 17) < 6 && Math.abs(Math.abs(pos.x) - 18) < 7 : pos.z > 3 && pos.z < 15 && Math.abs(pos.x) < 8));
        const bob = ground && !slide ? Math.min(s.speed, 7) * (1 - s.ads * .88) : 0;
        eye = damp(eye, pos.y + height - .29, ground ? 18 : 30, dt);
        roll = damp(roll, slide ? .15 : 0, 10, dt);
        camera.position.set(pos.x, eye - land + Math.sin(phase * 2) * bob * .004, pos.z);
        time += dt;
        const breath = (1 - s.ads * .76);
        camera.position.y += .009 * Math.sin(time * 1.7) * breath;
        s.feet.copy(pos);
        s.phase = phase % (Math.PI * 2);
        const offset = s.lean = peek(forward, right, slide ? 0 : key('KeyE') - key('KeyQ'), s.ads > .45, dt);
        lag = damp(lag, Math.max(-.045, Math.min(.045, s.swayX)), 20, dt);
        const jitter = (Math.sin(41 * time) + .6 * Math.sin(61 * time)) * (.00036 + bob * .00012) * breath;
        camera.rotation.set(s.pitch + s.up - land * .28 + jitter + .002 * Math.sin(time * 1.7) * breath, s.yaw + s.side + lag * breath, roll - offset * .31 + Math.sin(phase) * bob * .002 + jitter, 'YXZ');
        s.up *= Math.exp(-6 * dt);
        s.side *= Math.exp(-8 * dt);
        s.swayX *= Math.exp(-10 * dt);
        s.swayY *= Math.exp(-10 * dt);
    };
}
type V3 = InstanceType<typeof V>;
