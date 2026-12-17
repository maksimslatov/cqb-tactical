import * as T from 'three';
import { model, overlay } from '../weapons/model';
import { operator } from '../player/operator';
const stage = new T.Scene(), pivot = new T.Group(), camera = new T.PerspectiveCamera(34, 1, .01, 16);
const actor = operator(), sun = new T.DirectionalLight(0xffe2c2, 3.8), rim = new T.DirectionalLight(0x9ad9ff, 3);
sun.position.set(1, 3, 3);
rim.position.set(-1, 1, -2);
stage.add(pivot, sun, rim, new T.HemisphereLight(0xcceaff, 0x887d78, 2));
pivot.add(actor.root);
const copies = new Map<number, ReturnType<typeof model>>();
const el = (id: string) => document.getElementById(id)!;
const host = el('preview'), svg = el('lines');
let renderer: T.WebGLRenderer | undefined, spin = 0, tilt = 0, zoom = 1, last = '', weapon: ReturnType<typeof model>;
function render() {
    if (!renderer)
        return;
    const canvas = renderer.domElement, parent = canvas.parentElement!;
    const w = parent.clientWidth, h = parent.clientHeight;
    if (!w || !h)
        return;
    const modal = parent !== host;
    const character = actor.root.visible;
    pivot.rotation.set(modal ? 0 : tilt, modal ? 0 : spin, 0, 'YXZ');
    camera.aspect = w / h;
    const length = weapon.flash.position.z * -weapon.length;
    const radius = character ? Math.max(3.5, 2 / camera.aspect) : Math.max(1.08, (length + .26) * 2.36 / camera.aspect);
    camera.position.set(0, .03, radius / (modal ? 1 : zoom));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(stage, camera);
    if (modal || character)
        return;
    svg.replaceChildren();
    const points = [[0, .11, -.14], [0, 0, weapon.flash.position.z], [0, -.075, weapon.flash.position.z + .2], [0, -.01, -.18]];
    const bounds = host.getBoundingClientRect();
    Array.from(el('nodes').children).forEach((node, i) => {
        const pt = weapon.root.localToWorld(new T.Vector3(...points[i])).project(camera);
        const x = (1 + pt.x) * w / 2, y = (1 - pt.y) * h / 2, rect = node.getBoundingClientRect();
        const x2 = rect.left - bounds.left + rect.width / 2, y2 = rect.top - bounds.top + rect.height / 2;
        const line = document.createElementNS(svg.namespaceURI!, 'path');
        line.setAttribute('d', 'M' + x + ' ' + y + ' V' + (y + y2) / 2 + ' L' + x2 + ' ' + y2);
        const dot = document.createElementNS(svg.namespaceURI!, 'circle');
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', String(y));
        dot.setAttribute('r', '4');
        svg.append(line, dot);
    });
}
host.onpointerdown = e => host.setPointerCapture(e.pointerId);
host.onpointermove = e => {
    if (!host.hasPointerCapture(e.pointerId))
        return;
    spin += e.movementX * .012;
    tilt = T.MathUtils.clamp(tilt + e.movementY * .009, -1.35, 1.35);
    render();
};
host.addEventListener('wheel', e => {
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * .001), .62, 2.2);
    render();
}, { passive: false });
new ResizeObserver(render).observe(host);
export function preview(character: boolean, g: number, values: number[], modal = false) {
    if (!renderer) {
        stage.environment = overlay.environment;
        renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    }
    const key = character ? 'actor' : String(g);
    if (key !== last) {
        spin = tilt = 0;
        zoom = 1;
        last = key;
    }
    const parent = modal ? el('sample') : host;
    if (renderer.domElement.parentElement !== parent)
        parent.append(renderer.domElement);
    if (!copies.has(g)) {
        const copy = model(g);
        overlay.remove(copy.root);
        pivot.add(copy.root);
        copies.set(g, copy);
    }
    weapon = copies.get(g)!;
    actor.root.visible = character;
    for (const m of copies.values())
        m.root.visible = m === weapon && !character;
    weapon.fit(values);
    actor.dress(values, g);
    actor.root.position.set(0, .64, 0);
    actor.root.rotation.y = 2.78;
    weapon.root.rotation.set(0, 1.43, -.08);
    weapon.root.position.set(-weapon.flash.position.z * weapon.length * .46, .045, .05);
    render();
}
