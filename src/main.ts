import './ui/style.css';
import { camera, scene, renderer, world, sun, init, damp } from './engine/core';
import { state as s, keys, controller, look } from './player/controller';
import { build, hits, plates, reset, sync } from './world/range';
import { select, load, status, update } from './weapons/system';
import { render, resizeFilm } from './engine/optics';
import { toggle } from './engine/light';
import { cover } from './player/cover';
import { sound } from './audio/sound';
const el = (id: string) => document.getElementById(id)!;
const val = (id: string) => +(el(id) as HTMLInputElement).value;
const weapon = el('weapon') as HTMLSelectElement, quality = el('quality') as HTMLSelectElement, start = el('start') as HTMLButtonElement;
await init();
build();
const move = controller();
let active = false, dirty = true;
renderer.autoClear = false;
function resize() {
    dirty = true;
    const q = quality.selectedIndex;
    renderer.setPixelRatio(Math.min(devicePixelRatio, [1.75, 1.15, .85][q]));
    renderer.setSize(innerWidth, innerHeight);
    resizeFilm();
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.shadowMap.enabled = q !== 2;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(q ? 1024 : 2048);
}
resize();
window.onresize = resize;
quality.onchange = resize;
el('volume').oninput = () => sound.volume(val('volume') / 100);
sound.volume(val('volume') / 100);
el('fov').oninput = () => el('degrees').textContent = val('fov') + '°';
weapon.onchange = () => select(weapon.selectedIndex);
el('reset').onclick = () => { reset(); dirty = true; el('reset').textContent = 'Hedefler hazır ✓'; };
start.disabled = false;
start.textContent = 'Antrenmana başla';
start.onclick = () => { void sound.start(); renderer.domElement.requestPointerLock(); };
document.onpointerlockchange = () => {
    active = document.pointerLockElement === renderer.domElement;
    el('menu').hidden = active;
    el('hud').hidden = !active;
    keys.clear();
    s.fire = s.tap = s.aim = false;
    start.textContent = 'Devam et';
    el('reset').textContent = 'Hedefleri sıfırla';
};
document.onkeydown = e => {
    if (!active || e.repeat)
        return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === 'KeyF') {
        toggle();
        sound.click();
    }
    if (e.code === 'KeyR')
        load();
    if (['Digit1', 'Digit2'].includes(e.code))
        select(weapon.selectedIndex = e.code === 'Digit1' ? 0 : 1);
};
document.onkeyup = e => keys.delete(e.code);
document.onmousemove = e => {
    if (!active)
        return;
    const factor = val('sens') * .00019 * (1 - s.ads * .46);
    look(e.movementX * factor, e.movementY * factor);
};
document.oncontextmenu = e => e.preventDefault();
document.onmousedown = e => {
    if (active) {
        if (!e.button)
            s.fire = s.tap = true;
        if (e.button === 2)
            s.aim = true;
    }
};
document.onmouseup = e => {
    if (!e.button)
        s.fire = false;
    if (e.button === 2)
        s.aim = false;
};
window.onblur = () => {
    if (active)
        document.exitPointerLock();
};
let last = performance.now(), acc = 0;
function frame(now: number) {
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    if (active) {
        acc += dt;
        while (acc >= 1 / 90) {
            world.timestep = 1 / 90;
            move(1 / 90, status().busy);
            world.step();
            acc -= 1 / 90;
        }
        sync();
        update(dt);
        const w = status();
        camera.fov = damp(camera.fov, val('fov') * (1 - .32 * s.ads) + (s.run ? 5 : 0), 15, dt);
        camera.updateProjectionMatrix();
        el('cross').style.setProperty('--gap', w.gap + 'px');
        el('cross').style.opacity = String(1 - s.ads);
        el('info').innerHTML = (cover.blocked ? 'NAMLU KAPALI' : cover.extension > .4 ? 'SİPER' : w.reload ? 'DOLDURULUYOR' : s.pose) + ' &nbsp; ' + weapon.selectedOptions[0].text + '<br><strong>' + w.ammo + '</strong> / ' + w.max;
        el('score').textContent = 'HEDEF  ' + hits + ' / ' + plates.size;
    }
    if (active || dirty) {
        dirty = false;
        render(active, dt);
    }
    requestAnimationFrame(frame);
}
camera.position.set(9, 2.4, 21);
camera.lookAt(0, 2, 8);
world.step();
requestAnimationFrame(frame);
