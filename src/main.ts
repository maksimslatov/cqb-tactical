import { menu, bindings, map, scoreboard } from './ui/menu';
import { battle } from './online/battle';
import { arena, switchArena, starts } from './world/arenas';
import { teleport } from './player/controller';
import { overlay } from "./weapons/model";
import { resetGuns, refit, zoom } from './weapons/system';
import { profile } from './profile/store';
import './ui/style.css';
import { camera, scene, renderer, world, sun, init, damp } from './engine/core';
import { state as s, keys, controller, look } from './player/controller';
import { hits, plates, reset, sync } from './world/range';
import { select, load, status, update } from './weapons/system';
import { render, resizeFilm } from './engine/optics';
import { toggle, relight } from './engine/light';
import { cover } from './player/cover';
import { sound } from './audio/sound';
const el = (id: string) => document.getElementById(id)!;
const val = (id: string) => +(el(id) as HTMLInputElement).value;
const weapon = el('weapon') as HTMLSelectElement, quality = el('quality') as HTMLSelectElement, start = el('start') as HTMLButtonElement;
await init();
overlay.environment = scene.environment;
overlay.environmentIntensity = 1.2;
switchArena(0);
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
    sun.shadow.mapSize.setScalar(q ? 1536 : 3072);
}
resize();
window.onresize = resize;
quality.onchange = resize;
el('volume').oninput = () => sound.volume(val('volume') / 100);
sound.volume(val('volume') / 100);
el('fov').oninput = () => el('degrees').textContent = val('fov') + '°';
weapon.onchange = () => select(weapon.selectedIndex);
el('reset').onclick = () => { reset(); dirty = true; el('reset').textContent = 'Hedefler hazır ✓'; };
function stage(id: number, force = false) {
    if (id === arena && !force)
        return;
    switchArena(id);
    relight(id);
    s.stage = id;
    resetGuns();
    refit();
    const [x, z] = starts[id][0];
    teleport(x, z);
    dirty = true;
}
window.addEventListener('arena', () => { stage(battle.room!.arena, true); });
window.addEventListener('spawn', resetGuns);
menu();
refit();
start.disabled = false;
start.onclick = () => {
    if (!battle.room)
        stage(map.selectedIndex);
    void sound.start();
    renderer.domElement.requestPointerLock();
};
document.onpointerlockchange = () => {
    active = document.pointerLockElement === renderer.domElement;
    el('menu').hidden = active;
    el('hud').hidden = !active;
    keys.clear();
    s.fire = s.tap = s.aim = false;
    el('board').hidden = true;
    dirty = true;
    start.textContent = battle.room?.winner ? 'Maç tamamlandı' : 'Devam et';
    el('reset').textContent = 'Hedefleri sıfırla';
};
const resolveKey = (key: string) => Object.keys(bindings).find(k => bindings[k] === key) ?? (key === 'ControlLeft' || key === 'ControlRight' ? key : '');
document.onkeydown = e => {
    if (!active || e.repeat)
        return;
    e.preventDefault();
    if (e.code === 'Tab') {
        el('board').hidden = false;
        return;
    }
    const code = resolveKey(e.code);
    keys.add(code);
    if (code === 'KeyF') {
        toggle();
        sound.click();
    }
    if (code === 'KeyR')
        load();
    if (/^Digit[1-5]$/.test(code)) {
        weapon.selectedIndex = Number(code.slice(-1)) - 1;
        weapon.dispatchEvent(new Event('change'));
    }
};
document.onkeyup = e => {
    keys.delete(resolveKey(e.code));
    if (e.code === 'Tab')
        el('board').hidden = true;
};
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
    battle.tick(dt, status().index, active);
    if (active) {
        el('board').textContent = battle.room ? scoreboard() : profile.name + ' · ' + profile.coins + ' ₵';
        el('dead').textContent = battle.alive ? '' : battle.room?.winner ? 'Maç tamamlandı' : 'Yeniden doğuyorsun…';
    }
    if (active && battle.alive) {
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
        camera.fov = damp(camera.fov, val('fov') * (1 - (1 - 1 / zoom()) * s.ads) + (s.run ? 5 : 0), 15, dt);
        camera.updateProjectionMatrix();
        el('cross').style.setProperty('--gap', w.gap + 'px');
        el('cross').style.opacity = String(1 - s.ads);
        el('info').innerHTML = (cover.blocked ? 'NAMLU KAPALI' : cover.extension > .4 ? 'SİPER' : w.reload ? 'DOLDURULUYOR' : s.pose) + ' &nbsp; ' + weapon.selectedOptions[0].text + '<br><strong>' + w.ammo + '</strong> / ' + w.max;
        el('score').textContent = (battle.me ? 'HP ' + battle.me.hp + ' · ' + battle.me.kills + 'K / ' + battle.me.deaths + 'D' : arena === 0 ? 'HEDEF ' + hits + ' / ' + plates.size : 'KEŞİF') + ' · ' + Math.floor(s.stamina) + '% · ' + profile.coins + ' ₵' + (s.cooldown ? ' · X ' + s.cooldown.toFixed(1) : '');
    }
    if (active || dirty) {
        dirty = false;
        render(active && battle.alive, dt);
    }
    requestAnimationFrame(frame);
}
camera.position.set(9, 2.4, 21);
camera.lookAt(0, 2, 8);
world.step();
requestAnimationFrame(frame);
