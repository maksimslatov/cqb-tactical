import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { scene, world, box } from '../engine/core';
import { finish, surface } from './materials';
export const metal = 0x334149;
export function block(x: number, y: number, z: number, w: number, h: number, d: number, c = 0xb8b5ac) {
    world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z));
    return finish(box(scene, x, y, z, w, h, d, c), c === 1 ? 'glass' : c === 0x987652 ? 'timber' : c === metal || c === 0xe4772c || c === 0x838889 ? 'rust' : h < .5 && w > 2 ? 'ground' : 'wall');
}
function barrel(x: number, z: number) {
    for (const [y, r, h] of [[.46, .32, .92], [.23, .337, .035], [.69, .337, .035], [.91, .33, .028]]) {
        const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 32), surface('rust'));
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
        world.createCollider(R.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y, z));
    }
}
export function ruins() {
    // Skylight above the landing
    for (const x of [-5, 5])
        block(x, 6, 9, 6, .24, 12.5);
    for (const z of [5.375, 12.625])
        block(0, 6, z, 4, .24, 5.25);
    for (const x of [-1.8, -.4, 1.8])
        block(x, 6, 9, .085, .18, 2, metal);
    for (const y of [0, 3]) {
        for (const z of [3, 15]) {
            if (y)
                block(0, y + .53, z, 2, 1.06, .25);
            for (const x of [-4.5, 4.5]) {
                block(x, y + 1.67, z, .055, 1.38, .1, metal);
                block(x, y + 2.06, z, 3, .045, .11, metal);
                block(x - .75, y + 2.22, z, 1.44, .26, .025, 1);
                for (let i = 0; i < 5; i++) {
                    const h = .14 + .1 * ((i * 3 + z) % 5);
                    block(x + 1.34 - i * .29, y + .98 + h / 2, z, .285, h, .024, 1);
                }
            }
        }
        block(2, y + .04, 8, .27, .08, 2, metal);
        block(5, y + .04, 9, 2, .08, .25, metal);
        block(3.1, y + 1.18, 8.84, 1.8, 2.34, .09, metal);
        for (let i = 0; i < 6; i++)
            block(3.1, y + 1.7 + i * .07, 8.77, 1.3, .03, .05, metal);
        for (const x of [-7.7, 7.7])
            for (const z of [4, 8, 12, 14])
                block(x, y + 1.5, z, .35, 3, .36);
    }
    // Store room, collapsed doorway and lockers
    block(5, 1.45, 14.74, 6, 2.9, .15, metal);
    for (const x of [3, 6.9]) {
        for (const h of [.3, 1.1, 1.9])
            block(x, h, 13.9, 1.65, .075, .65, metal);
        for (const dx of [-.8, .8])
            block(x + dx, 1, 13.9, .08, 2, .65, metal);
    }
    block(-1.7, 1.45, 12, .25, 2.9, 3);
    block(-3.1, 1.45, 10.5, 3, 2.9, .24);
    for (let i = 0; i < 5; i++)
        block(-1.42 + i * .19, .23 * (5 - i), 10.5, .19, .46 * (5 - i), .24);
    block(.74, .47, 12, .67, .94, 2, metal);
    for (let i = 0; i < 7; i++)
        block(.39, .48, 11.22 + i * .24, .05, .56, .04, metal);
    for (let i = 0; i < 8; i++)
        block(-3.7, .15, 13 + i * .15, i === 3 ? .63 : 1.52, .065, .125, 0x987652);
    for (const x of [-4.3, -3.1])
        block(x, .065, 13.52, .13, .13, 1.25, 0x987652);
    block(-2, 4.45, 11, 5, 2.9, .22);
    block(1.88, 4.45, 11, .28, 2.9, .22);
    block(1.12, 5.63, 11, 1.25, .52, .22);
    block(1.12, 3.04, 11, 1.25, .08, .26, metal);
    for (const x of [-10, 10]) {
        for (let j = 0; j < 7; j++) {
            const h = .42 + ((j * 7) % 5) * .57;
            block(x + j * .46 - 1.38, h / 2, -5, .46, h, .55);
        }
        for (let i = 0; i < 4; i++)
            barrel(x + (i % 2) * .72, -2 - Math.floor(i / 2) * .74);
        block(x, .51, -18, 4, 1.02, .65);
        for (let i = 0; i < 7; i++) {
            const z = -i * 8;
            block(x * 1.55, 4, z, 2, 8, 6);
            for (let j = 0; j < 4; j++)
                block(x * 1.44, 5, z - 2 + j * 1.3, .21, 2.3, .96, metal);
        }
    }
    for (let i = 0; i < 36; i++) {
        const h = .04 + .09 * (i % 5) / 5;
        block(-1 + ((i * 137 % 37) / 37) * 2, h / 2, 13.7 + ((i * 43 % 37) / 37) * 1.1, .18, h, .23);
    }
}
