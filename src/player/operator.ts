import * as T from 'three';
import { box } from '../engine/core';
import { paint } from '../weapons/parts';
let woodland: T.MeshStandardMaterial | undefined;
function uniform(index: number) {
    if (index !== 1)
        return paint(index === 2 ? 1 : 0);
    if (!woodland) {
        woodland = paint(1).clone();
        woodland.color.setHex(0x5d6842);
    }
    return woodland;
}
export function operator() {
    const root = new T.Group(), torso = new T.Group(), head = new T.Group(), arms = new T.Group();
    const waist = new T.Group(), shoulders = new T.Group();
    root.add(waist);
    waist.add(torso);
    torso.add(shoulders);
    waist.position.y = -.72;
    torso.position.y = .72;
    shoulders.position.y = -.29;
    arms.position.y = .29;
    shoulders.add(arms);
    torso.add(head);
    const dark = 0x20262a, cloth = 0x52574a;
    const suit = [box(torso, 0, -.46, 0, .43, .65, .29, cloth)];
    const vest = box(torso, 0, -.43, 0, .49, .48, .34, dark);
    vest.material = vest.material.clone();
    box(head, 0, .015, 0, .285, .33, .26, dark);
    box(head, 0, .043, -.14, .27, .079, .038, 0x3e4d50);
    const helmet = box(head, 0, .176, 0, .335, .16, .33, cloth);
    const mask = box(head, 0, -.06, -.15, .2, .13, .09, dark);
    const legs: T.Group[] = [], hands: T.Mesh[] = [];
    for (const side of [-1, 1]) {
        const hip = new T.Group(), knee = new T.Group();
        hip.position.set(side * .13, -.72, 0);
        root.add(hip);
        knee.position.y = -.38;
        hip.add(knee);
        legs.push(hip);
        suit.push(box(hip, 0, -.19, 0, .19, .39, .22, cloth), box(knee, 0, -.18, 0, .16, .36, .19, cloth));
        box(knee, 0, -.02, -.09, .17, .14, .085, dark);
        box(knee, 0, -.35, -.04, .20, .13, .31, dark);
        const arm = box(arms, side * .262, -.34, -.206, .15, .16, .55, cloth);
        suit.push(arm);
        const glove = box(arms, side * .133, -.32, -.483, .17, .15, .145, dark);
        glove.material = glove.material.clone();
        hands.push(glove);
        for (let i = 0; i < 3; i++)
            box(torso, side * .14, -.54 + i * .09, -.19, .14, .069, .062, cloth);
    }
    const gun = box(arms, .055, -.24, -.52, .094, .135, .76, dark);
    const muzzle = box(arms, .055, -.245, -.95, .055, .055, .18, dark);
    const flash = new T.Mesh(new T.OctahedronGeometry(.065), new T.MeshBasicMaterial({ color: 0xffbd50, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
    flash.visible = false;
    flash.raycast = () => { };
    arms.add(flash);
    function dress(v: number[], i: number) {
        helmet.scale.y = [.12, .21, .17][v[4]];
        mask.visible = v[4] !== 0;
        mask.scale.z = v[4] === 2 ? .17 : .08;
        vest.material.color.setHex([0x292e2e, 0x515639, 0x958567][v[5]]);
        hands.forEach(h => (h.material as T.MeshStandardMaterial).color.setHex([dark, 0x926444, 0x848585][v[6]]));
        suit.forEach(m => m.material = uniform(v[7]));
        gun.material = paint(v[3]);
        gun.scale.z = [.76, .86, .55, 1, .32][i];
        muzzle.position.z = -.54 - gun.scale.z / 2;
        flash.position.copy(muzzle.position);
    }
    let recoil = 0, phase = 0, gait = 0, low = 0;
    const damp = T.MathUtils.damp;
    function animate(p: {
        yaw: number;
        pitch: number;
        lean: number;
        low: boolean;
        dash: boolean;
        speed?: number;
        run?: boolean;
        phase?: number;
        ads?: number;
    }, dt: number, travel: number) {
        const turn = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));
        const speed = Math.min(10, Math.max(0, p.speed ?? travel));
        const aim = Math.min(1, Math.max(0, p.ads ?? 0));
        const pitch = T.MathUtils.clamp(p.pitch, -1.38, 1.38);
        const run = p.run || p.dash;
        root.rotation.y += turn(p.yaw - root.rotation.y) * (1 - Math.exp(-dt * (run ? 10 : 6)));
        waist.rotation.y += turn(p.yaw - root.rotation.y - waist.rotation.y) * (1 - Math.exp(-dt * 30));
        waist.rotation.z = damp(waist.rotation.z, -T.MathUtils.clamp(p.lean, -.6, .6) * .95, 15, dt);
        waist.rotation.x = damp(waist.rotation.x, pitch * .16, 16, dt);
        head.rotation.x = damp(head.rotation.x, pitch * .84, 23, dt);
        shoulders.rotation.x = damp(shoulders.rotation.x, pitch * .84 - (run ? .38 : 0) + recoil * .17, 24, dt);
        recoil *= Math.exp(-dt * 15);
        low = damp(low, +p.low, 14, dt);
        gait = damp(gait, Math.min(1, speed / 4), 14, dt);
        phase += speed * 2.6 * dt;
        if (p.phase !== undefined)
            phase += turn(p.phase - phase) * (1 - Math.exp(-dt * 12));
        const rise = .025 * gait * Math.abs(Math.sin(phase));
        waist.position.y = -.72 + rise;
        shoulders.position.y = damp(shoulders.position.y, -.29 + aim * .15 + rise, 14, dt);
        shoulders.position.z = recoil * .075;
        shoulders.rotation.z = damp(shoulders.rotation.z, run ? -.32 : 0, 14, dt);
        legs.forEach((hip, i) => {
            const swing = Math.sin(phase + i * Math.PI) * gait;
            const bend = low * 1.17;
            hip.rotation.x = bend + swing * (run ? .64 : .39);
            hip.children[0].rotation.x = -2 * bend - Math.max(0, -swing) * .62;
        });
        return .76 * (1 - Math.cos(low * 1.17));
    }
    return { dispose() { flash.geometry.dispose(); flash.material.dispose(); vest.material.dispose(); hands.forEach(h => (h.material as T.Material).dispose()); }, root, waist, shoulders, arms, torso, legs, head, flash, dress, animate, fire: () => { recoil = 1; } };
}
