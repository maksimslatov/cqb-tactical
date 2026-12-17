import R from '@dimforge/rapier3d-compat';
import { V, world, damp, camera } from '../engine/core';
import type { Vector3 } from 'three';
const up = new V(0, 1, 0);
export const cover = { lift: 0, side: 0, extension: 0, tuck: 0, blocked: false };
export function distance(p: Vector3, d: Vector3, max: number) {
    return world.castRay(new R.Ray(p, d), max, true, undefined, 0xffff0001)?.toi ?? max;
}
export function peek(forward: Vector3, right: Vector3, input: number, ads: boolean, dt: number) {
    const p = camera.position;
    const near = (o: Vector3) => distance(o, forward, 1.24) < 1.24;
    const requested = !!input || ads || distance(p, forward, .72) < .72;
    const auto = !input && !ads;
    let shift = input * .46, lift = 0;
    if (requested && near(p)) {
        for (const y of [.18, .36, .52]) {
            if (distance(p, up, y + .09) < y + .09)
                break;
            if (!near(p.clone().addScaledVector(up, y))) {
                lift = y;
                break;
            }
        }
        if (!lift) {
            for (const sign of input ? [input] : [1, -1]) {
                const dir = right.clone().multiplyScalar(sign);
                if (distance(p, dir, .68) > .64 && !near(p.clone().addScaledVector(dir, .58))) {
                    shift = .58 * sign;
                    break;
                }
            }
        }
    }
    if (auto) {
        lift = 0;
        shift *= .22;
    }
    cover.lift = Math.min(damp(cover.lift, lift, 14, dt), Math.max(0, distance(p, up, .64) - .085));
    p.y += cover.lift;
    cover.side = damp(cover.side, shift, 14, dt);
    const dir = right.clone().multiplyScalar(Math.sign(cover.side) || 1);
    const delta = Math.min(Math.abs(cover.side), Math.max(0, distance(p, dir, .71) - .09));
    p.addScaledVector(dir, delta);
    cover.extension = damp(cover.extension, requested && !near(p) && (delta > .1 || cover.lift > .04 || near(p.clone().addScaledVector(up, -.59))) ? 1 : 0, 14, dt);
    return delta * Math.sign(cover.side);
}
export function clearance(pistol: boolean, ads: number, dt: number, extra = 0) {
    const p = camera.position, q = camera.quaternion;
    const front = new V(0, 0, -1).applyQuaternion(q);
    const grip = new V(.18 * (1 - ads), -.19 + .09 * ads, 0).applyQuaternion(q);
    const reach = extra + (pistol ? .5 : .95) + ads * .15 + cover.extension * .07;
    const available = Math.min(distance(p, front, reach + .12), distance(p.clone().add(grip), front, reach + .12));
    const amount = Math.max(0, Math.min(1, (reach + .1 - available) / .38));
    cover.tuck = Math.max(amount, damp(cover.tuck, amount, 16, dt));
    cover.blocked = available < reach + (cover.blocked ? .09 : .025) || cover.tuck > .32;
    return cover.tuck;
}
