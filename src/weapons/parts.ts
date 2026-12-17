import * as T from 'three';
import { box } from '../engine/core';
const colors = [0x20262a, 0xa78c62, 0x343b40, 0xa76943];
const finishes = new Map<number, T.MeshStandardMaterial>();
export function paint(i: number) {
    if (!finishes.has(i)) {
        const mat = new T.MeshStandardMaterial({ color: colors[i], roughness: i === 2 ? .32 : .49, metalness: i === 1 ? .22 : .46 });
        if (i === 1 || i === 2) {
            const a = document.createElement('canvas');
            a.width = a.height = 128;
            const c = a.getContext('2d')!;
            c.fillStyle = '#eee';
            c.fillRect(0, 0, 128, 128);
            for (let j = 0; j < 256; j++) {
                c.fillStyle = i === 2 ? '#767676' : j % 2 ? '#c5b8a4' : '#888072';
                if (i === 2)
                    c.fillRect(j % 16 * 8, Math.floor(j / 16) * 8, 4, 8);
                else
                    c.fillRect(j * 73 % 128, j * 17 % 128, 18, 5);
            }
            mat.map = new T.CanvasTexture(a);
        }
        if (i === 3) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 128;
            const c = canvas.getContext('2d')!;
            c.fillStyle = '#ead4ac';
            c.fillRect(0, 0, 128, 128);
            for (let j = 0; j < 720; j++) {
                c.fillStyle = j % 2 ? '#744434' : '#534d49';
                c.fillRect(j * 47 % 128, Math.floor(j * j * .33) % 128, 4, 6);
            }
            mat.map = new T.CanvasTexture(canvas);
            mat.roughness = .76;
        }
        finishes.set(i, mat);
    }
    return finishes.get(i)!;
}
export function accessories(root: T.Group, end: number) {
    const groups = Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => new T.Group()));
    for (const row of groups)
        root.add(...row);
    const black = 0x151a1c;
    function tube(g: T.Group, y: number, z: number, r: number, d: number, hollow = false) {
        const m = new T.Mesh(new T.CylinderGeometry(r, r, d, 32, 1, hollow), new T.MeshStandardMaterial({ color: black, side: T.DoubleSide }));
        m.rotation.x = Math.PI / 2;
        m.position.set(0, y, z);
        g.add(m);
    }
    for (let i = 0; i < 5; i++) {
        const g = groups[0][i];
        box(g, 0, .066, -.135, .067, .022, .09, black);
        if (i === 0) {
            for (const x of [-.018, .018])
                box(g, x, .09, -.11, .012, .039, .02, black);
            box(g, 0, .086, end + .09, .006, .048, .014, black);
        }
        else {
            if (i === 2) {
                for (const x of [-.042, .042])
                    box(g, x, .11, -.135, .009, .08, .055, black);
                box(g, 0, .15, -.135, .09, .009, .055, black);
            }
            else {
                tube(g, .111, -.14, .038, i === 1 ? .05 : i * .058, true);
                tube(g, .111, -.12, .041, .018, true);
            }
            const dot = new T.Mesh(new T.SphereGeometry(.0022), new T.MeshBasicMaterial({ color: 0xff2615 }));
            dot.position.set(0, .111, -.135);
            g.add(dot);
        }
    }
    tube(groups[1][1], 0, end - .078, .034, .17);
    tube(groups[1][2], 0, end - .02, .03, .052);
    for (let j = 0; j < 3; j++)
        box(groups[1][2], 0, 0, end - j * .016, .063, .02, .008, 0x41494d);
    box(groups[2][1], .043, -.054, end + .15, .05, .042, .12, black);
    box(groups[2][2], 0, -.129, end + .18, .052, .16, .066, black);
    return groups;
}
