import { world, scene, replaceWorld } from '../engine/core';
import { block as b, metal } from './ruins';
import { build, reset, plates, releaseInstances } from './range';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeSurfaces } from './materials';
import type { Object3D } from 'three';
function walls(w: number, d: number) {
    b(0, -.2, 0, w * 2, .4, d * 2);
    for (const i of [-1, 1]) {
        b(i * w, 3, 0, .4, 6, d * 2);
        b(0, 3, i * d, w * 2, 6, .4);
    }
}
function stairs(x: number, z: number, sign: number) {
    for (let i = 0; i < 16; i++) {
        const h = (i + 1) * 3 / 16;
        b(x, h / 2, z + sign * (i + .5) * .375, 2, h, .375, metal);
    }
}
function hangar() {
    walls(14, 20);
    b(0, 2.88, 0, 24, .24, 3, metal);
    for (const s of [-1, 1]) {
        stairs(10 * s, 7.5 * s, -s);
        b(0, 4, s * 1.45, 17, .08, .08, metal);
        for (let i = -8; i <= 8; i += 2)
            b(i, 3.5, s * 1.45, .06, 1, .06, metal);
        b(6 * s, 1.43, 0, .42, 2.86, 2.7, metal);
        b(0, 7.3, 11 * s, 28, .28, 17, metal);
        for (let i = -18; i <= 18; i += 6) {
            b(13.5 * s, 3.65, i, .54, 7.3, .65, metal);
            if (s === 1)
                b(0, 6.8, i, 27, .42, .3, metal);
        }
        for (const x of [-6, 5]) {
            b(x * s, 1.32, s * 10, 2.9, 2.64, 6, metal);
            for (let i = 0; i < 16; i++)
                for (const dx of [-1.47, 1.47])
                    b(x * s + dx, 1.32, s * (7.2 + i * .37), .065, 2.58, .1, metal);
        }
        b(s * 1.6, .54, s * 13, 3, 1.08, .74);
        b(-s * 3, .49, s * 4, 3, .98, .7, 0x987652);
        b(s * 8, 3.5, 0, 1.6, 1, 1.4);
    }
}
function district() {
    walls(34, 34);
    for (const x of [-18, 18])
        for (const z of [-17, 17]) {
            b(x, 2.88, z, 14, .24, 12);
            stairs(x + 3.58, z + 12, -1);
            for (const s of [-1, 1]) {
                b(x + s * 7, 3, z, .32, 6, 12);
                for (const y of [0, 3]) {
                    for (const dx of [-5.5, 5.5, -1.65, 1.65])
                        b(x + dx, y + 1.5, z + s * 6, 1.7, 3, .3);
                    b(x - 3.58, y + .52, z + s * 6, 2.16, 1.04, .32);
                    b(x - 3.58, y + 2.74, z + s * 6, 2.16, .52, .32);
                    if (s < 0 || !y)
                        b(x + 3.58, y + .53, z + s * 6, 2.16, 1.06, .3);
                    b(x + 2 * s, y + .5, z, 2, 1, .65, metal);
                }
                b(x + s * 4.4, 6, z, 5.4, .25, 12);
            }
            b(x, 1.45, z + 2, 5, 2.9, .2);
            b(x, 3.55, z + 2, 5, 1.1, .2);
        }
    for (const s of [-1, 1]) {
        b(7 * s, 1.48, 0, .65, 2.96, 8);
        b(0, .61, 7 * s, 6, 1.22, .6);
        for (let i = -2; i <= 2; i++) {
            b(27 * s, 1.24, i * 10, 2, 2.48, 5, metal);
            b(4 * s, .54, i * 12 + 4, 2.5, 1.08, 1);
        }
        for (let i = 0; i < 7; i++)
            b(14 * s + i * s, 1 + i % 3 * .3, 2 * s, 1, 2 + i % 3 * .6, .48);
    }
}
export const starts = [
    [[-.13, 13.28], [0, -7], [-7, -7], [7, -7], [-6, 4.8], [6, 4.8], [-12, -20], [12, -20]],
    [[0, 17], [0, -17], [11, 15], [-11, -15], [-11, 15], [11, -15], [12, 3], [-12, -3]],
    [[0, 30], [0, -30], [30, 28], [-30, -28], [-30, 28], [30, -28], [30, 0], [-30, 0]]
];
export let arena = -1;
let objects: Object3D[] = [];
function batch(nodes: Object3D[]) {
    const groups = new Map<string, T.Mesh[]>();
    for (const m of nodes) {
        if (!(m instanceof T.Mesh) || m instanceof T.InstancedMesh || !(m.userData.staticBlock || m.userData.sharedBox || m.geometry.type === "CylinderGeometry"))
            continue;
        const key = m.material.uuid;
        if (!groups.has(key))
            groups.set(key, []);
        groups.get(key)!.push(m);
    }
    for (const group of groups.values()) {
        if (group.length < 2)
            continue;
        const geometries = group.map(m => { m.updateMatrix(); return (m.userData.sharedBox ? m.geometry.clone() : m.geometry).applyMatrix4(m.matrix); });
        const merged = mergeGeometries(geometries);
        if (!merged)
            throw Error('Harita geometrisi birleştirilemedi');
        const mesh = new T.Mesh(merged, group[0].material);
        mesh.castShadow = mesh.receiveShadow = true;
        scene.add(mesh);
        for (const m of group) {
            m.removeFromParent();
            if (!m.userData.sharedBox)
                m.geometry.dispose();
        }
    }
}
export function switchArena(id: number, force = false) {
    if (arena === id && !force)
        return;
    if (arena !== -1) {
        if (arena === 0)
            reset();
        plates.clear();
        releaseInstances();
        for (const obj of objects) {
            obj.removeFromParent();
            obj.traverse(m => {
                if (!(m instanceof T.Mesh) || m.userData.sharedBox)
                    return;
                m.geometry.dispose();
                if (m.material instanceof T.MeshBasicMaterial) {
                    m.material.map?.dispose();
                    m.material.dispose();
                }
            });
        }
        objects = [];
        disposeSurfaces();
        replaceWorld();
    }
    const before = scene.children.length;
    [build, hangar, district][id]();
    batch(scene.children.slice(before));
    objects = scene.children.slice(before);
    arena = id;
    world.step();
}
