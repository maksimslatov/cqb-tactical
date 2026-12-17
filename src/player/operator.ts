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
    root.add(torso);
    torso.add(head, arms);
    const dark = 0x20262a, cloth = 0x52574a;
    const suit = [box(torso, 0, -.46, 0, .43, .65, .29, cloth)];
    const vest = box(torso, 0, -.43, 0, .49, .48, .34, dark);
    vest.material = vest.material.clone();
    box(head, 0, .015, 0, .285, .33, .26, dark);
    box(head, 0, .043, -.14, .27, .079, .038, 0x3e4d50);
    const helmet = box(head, 0, .176, 0, .335, .16, .33, cloth);
    const mask = box(head, 0, -.06, -.15, .2, .13, .09, dark);
    const legs: T.Mesh[] = [], hands: T.Mesh[] = [];
    for (const side of [-1, 1]) {
        const leg = box(root, side * .134, -1.12, 0, .197, .76, .237, cloth);
        legs.push(leg);
        suit.push(leg);
        box(root, side * .134, -1.45, -.04, .206, .16, .32, dark);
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
    const flash = new T.PointLight(0xffc05b, 0, 2);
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
    return { root, arms, torso, legs, head, flash, dress };
}
