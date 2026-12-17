import * as T from 'three';
import { model, overlay } from '../weapons/model';
import { operator } from '../player/operator';
import { kit } from '../profile/store';
const host = document.getElementById('preview')!, stage = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .01, 10);
const actor = operator(), sun = new T.DirectionalLight(0xffe2c2, 3.8);
sun.position.set(1, 3, 3);
stage.add(actor.root, sun, new T.HemisphereLight(0xcceaff, 0x887d78, 2));
const copies = new Map<number, ReturnType<typeof model>>();
let renderer: T.WebGLRenderer | undefined;
export function preview(page: number, g: number) {
    host.hidden = page !== 1 && page !== 2 && page !== 3;
    if (host.hidden)
        return;
    if (!renderer) {
        renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
        host.append(renderer.domElement);
    }
    if (!copies.has(g)) {
        const copy = model(g);
        overlay.remove(copy.root);
        stage.add(copy.root);
        copies.set(g, copy);
    }
    const gun = copies.get(g)!;
    actor.root.visible = page === 2;
    for (const m of copies.values())
        m.root.visible = m === gun && !actor.root.visible;
    gun.fit(kit(g));
    actor.dress(kit(g), g);
    actor.root.position.set(0, .64, 0);
    actor.root.rotation.y = 2.58;
    gun.root.rotation.set(0, 1.18, -.12);
    gun.root.position.set(.39 * gun.length, .05, .12);
    const w = host.clientWidth, h = host.clientHeight;
    camera.aspect = w / h;
    camera.position.set(0, .09, page === 2 ? 3.55 : Math.max(1.55, 2.7 / camera.aspect));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(stage, camera);
}
