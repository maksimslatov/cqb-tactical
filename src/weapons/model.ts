import { paint, accessories } from './parts';
import * as T from 'three';
import { box } from '../engine/core';
export const overlay = new T.Scene(), view = new T.PerspectiveCamera(65, 1, .01, 4);
const key = new T.DirectionalLight(0xdce6ed, 1.65);
key.position.set(-2, 4, 1);
overlay.add(key, new T.HemisphereLight(0xdce7ef, 0x766e60, .98));
export function model(i: number) {
    const p = i === 4, length = [1, 1.12, .77, 1.32, 1][i];
    const root = new T.Group(), mag = new T.Group(), bolt = new T.Group();
    overlay.add(root);
    root.add(mag, bolt);
    const dark = 0x191e21, metal = 0x40494b, sand = 0x796746;
    const part = (x: number, y: number, z: number, w: number, h: number, d: number, c = dark) => box(root, x, y, z, w, h, d, c);
    const mount = part(.047, -.039, p ? -.274 : -.56, .043, .047, .119, metal);
    const end = p ? -.36 : -.81;
    function tube(z: number, r: number, len: number, c: number) {
        const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 20), new T.MeshStandardMaterial({ color: c, metalness: .55, roughness: .45 }));
        m.rotation.x = Math.PI / 2;
        m.position.set(0, 0, z);
        root.add(m);
    }
    const receiver = part(0, -.026, -.174, .083, .087, .285, p ? dark : sand);
    box(bolt, 0, .021, -.18, .079, .052, .286, metal);
    part(0, -.134, -.112, .069, .19, .087).rotation.x = -.19;
    box(mag, 0, -.161, p ? -.107 : -.255, .063, .214, p ? .076 : .096, metal);
    for (let i = 0; i < 4; i++)
        box(mag, 0, -.11 - i * .04, p ? -.107 : -.255, .068, .009, p ? .082 : .099, dark);
    part(0, -.105, -.183, .023, .01, .072);
    part(0, -.085, -.21, .023, .049, .011);
    part(0, -.08, -.17, .012, .035, .012, metal).rotation.x = .35;
    tube(end + .065, .022, .13, dark);
    if (!p) {
        part(0, -.018, -.487, .088, .097, .35, sand);
        part(0, -.034, .052, .074, .099, .18);
        for (let i = 0; i < 10; i++) {
            part(0, -.012, -.344 - i * .032, .09, .022, .021);
            part(0, -.045, -.344 - i * .032, .091, .01, .021, metal);
        }
        tube(-.7, .029, .06, metal);
        for (let i = 0; i < 4; i++)
            tube(-.755 - i * .014, .025, .008, metal);
        part(-.041, -.104, -.475, .112, .099, .152, 0x403d31);
        part(-.155, -.207, -.31, .125, .14, .42, 0x545749).rotation.set(-.44, -.56, 0);
    }
    for (let i = 0; i < (p ? 13 : 32); i++)
        part(0, .051, -.056 - i * .018, .062, .009, .011);
    for (let i = 0; i < 8; i++)
        box(bolt, 0, .019, -.054 - i * .009, .082, .037, .004, dark);
    part(-.044, -.022, -.181, .013, .018, .057, metal);
    part(-.047, -.022, -.17, .014, .006, .013, 0xd67935);
    const groups = accessories(root, end);
    root.scale.z = length;
    if (i === 1) {
        mag.rotation.x = .24;
        mag.scale.y = 1.17;
        part(0, .056, -.39, .08, .012, .27, metal);
    }
    if (i === 2) {
        mag.scale.set(.67, 1.32, .71);
        part(0, -.086, -.31, .08, .13, .08, dark);
    }
    if (i === 3) {
        mag.scale.y = .62;
        part(.075, .025, -.091, .11, .021, .023, metal);
        part(.121, .021, -.091, .034, .035, .034, dark);
    }
    const flash = new T.Group();
    flash.position.z = end;
    root.add(flash);
    const light = new T.PointLight(0xffbf64, 1.8, 1.4);
    flash.add(light);
    for (let i = 0; i < 14; i++) {
        const m = new T.Mesh(new T.OctahedronGeometry(.012), new T.MeshBasicMaterial({ color: i % 2 ? 0xffaf34 : 0xffffcb, transparent: true, opacity: .84, blending: T.AdditiveBlending }));
        m.scale.z = 2 + Math.random() * 6;
        m.position.set((Math.random() - .5) * .09, (Math.random() - .5) * .09, -Math.random() * .15);
        flash.add(m);
    }
    flash.visible = false;
    function fit(v: number[]) {
        groups.forEach((row, k) => row.forEach((g, j) => g.visible = j === v[k]));
        receiver.material = paint(v[3]);
        for (const m of root.children)
            if (m instanceof T.Mesh && m.position.z === -.487)
                m.material = receiver.material;
        flash.position.z = end - (v[1] === 1 ? .16 : v[1] === 2 ? .047 : 0);
    }
    return { root, mag, bolt, flash, mount, fit, length };
}
