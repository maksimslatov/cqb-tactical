import { presets, detect, calibrate } from './engine/quality';
import { textureSize } from './world/materials';
import { lightLevel } from './engine/light';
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
let active = false, dirty = true, connecting = false;
renderer.autoClear = false;
let automatic = detect(renderer.getContext()), frames = 0, since = 0, done = false;
try {
    const q = Number(localStorage.getItem('saha.quality'));
    if (Number.isInteger(q) && q >= 0 && q <= 4)
        quality.selectedIndex = q;
}
catch { }
function resize() {
    dirty = true;
    const q = quality.selectedIndex ? quality.selectedIndex - 1 : automatic;
    const preset = presets[q];
    textureSize(preset.size);
    renderer.setPixelRatio(q === 0 ? 1 : Math.min(devicePixelRatio, preset.ratio));
    renderer.setSize(innerWidth, innerHeight);
    resizeFilm(q === 0);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    sun.castShadow = renderer.shadowMap.enabled = preset.shadow > 0;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(preset.shadow || 512);
    lightLevel(q);
    renderer.info.autoReset = false;
    (el('fx') as HTMLInputElement).disabled = q === 0;
    el('gpu').textContent = (quality.selectedIndex ? 'Manuel' : 'Otomatik') + ' · ' + preset.name + ' · ' + preset.size + ' px doku';
}
resize();
switchArena(0);
let move = controller();
window.onresize = resize;
quality.onchange = () => {
    try {
        localStorage.setItem('saha.quality', String(quality.selectedIndex));
    }
    catch { }
    frames = 0;
    done = false;
    resize();
};
el('volume').oninput = () => sound.volume(val('volume') / 100);
sound.volume(val('volume') / 100);
weapon.onchange = () => select(weapon.selectedIndex);
el('reset').onclick = () => { reset(); dirty = true; el('reset').textContent = 'Hedefler hazır ✓'; };
function stage(id: number, force = false) {
    if (id === arena && !force)
        return;
    resetGuns();
    switchArena(id, force);
    move = controller();
    relight(id);
    s.stage = id;
    refit();
    const [x, z] = starts[id][0];
    teleport(x, z);
    dirty = true;
}
window.addEventListener('depart', () => stage(0, true));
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
// Request pointer lock in the click handler while browser activation is valid.
window.addEventListener('prejoin', () => {
    connecting = true;
    void sound.start();
    renderer.domElement.requestPointerLock()?.catch(() => { });
});
function locked(force = false) {
    active = !connecting && (force || document.pointerLockElement === renderer.domElement);
    el('menu').hidden = active;
    el('hud').hidden = !active;
    keys.clear();
    s.fire = s.tap = s.aim = false;
    el('board').hidden = true;
    dirty = true;
    start.textContent = battle.room?.winner ? 'Maç tamamlandı' : 'Devam et';
    el('reset').textContent = 'Hedefleri sıfırla';
}
;
document.onpointerlockchange = () => locked();
window.addEventListener('joined', () => {
    connecting = false;
    locked(true);
    if (!document.pointerLockElement)
        el('dead').textContent = 'Fareyi etkinleştirmek için sahneye tıkla';
});
window.addEventListener('joinfailed', () => {
    connecting = false;
    if (document.pointerLockElement)
        document.exitPointerLock();
});
const resolveKey = (key: string) => Object.keys(bindings).find(k => bindings[k] === key) ?? (key === 'ControlLeft' || key === 'ControlRight' ? key : '');
document.onkeydown = e => {
    if (active && !document.pointerLockElement && e.code === 'Escape') {
        locked();
        return;
    }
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
    if (active && !document.pointerLockElement) {
        void renderer.domElement.requestPointerLock();
        return;
    }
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
    if (document.pointerLockElement)
        document.exitPointerLock();
    else if (active)
        locked();
};
let lastInfo = '', lastScore = '', lastGap = -1, lastOpacity = -1, playFov = val('fov');
el('fov').oninput = () => { playFov = val('fov'); el('degrees').textContent = playFov + '°'; };
const meter = el('meter') as HTMLInputElement, fpsText = el('fps');
let sampleStart = 0, samples = 0, physicsTime = 0, renderTime = 0, calls = 0, measuring = false;
meter.onchange = () => { measuring = meter.checked; fpsText.hidden = !measuring; sampleStart = performance.now(); samples = physicsTime = renderTime = calls = 0; dirty = true; };
function hud() {
    if (!active)
        return;
    const w = status();
    if (!el('board').hidden)
        el('board').textContent = battle.room ? scoreboard() : profile.name + ' · ' + profile.coins + ' ₵';
    const message = !document.pointerLockElement ? 'Fareyi etkinleştirmek için sahneye tıkla' : battle.alive ? '' : battle.room?.winner ? 'Maç tamamlandı' : 'Yeniden doğuyorsun…';
    if (el('dead').textContent !== message)
        el('dead').textContent = message;
    const gap = Math.round(w.gap), opacity = Math.round(20 - 20 * s.ads);
    if (lastGap !== gap) {
        el('cross').style.setProperty('--gap', gap + 'px');
        lastGap = gap;
    }
    if (lastOpacity !== opacity) {
        el('cross').style.opacity = String(opacity / 20);
        lastOpacity = opacity;
    }
    const info = (cover.blocked ? 'NAMLU KAPALI' : cover.extension > .4 ? 'SİPER' : w.reload ? 'DOLDURULUYOR' : s.pose) + ' &nbsp; ' + weapon.selectedOptions[0].text + '<br><strong>' + w.ammo + '</strong> / ' + w.max;
    if (info !== lastInfo) {
        el('info').innerHTML = info;
        lastInfo = info;
    }
    const score = (battle.me ? 'HP ' + battle.me.hp + ' · ' + battle.me.kills + 'K / ' + battle.me.deaths + 'D' : arena === 0 ? 'HEDEF ' + hits + ' / ' + plates.size : 'KEŞİF') + ' · ' + Math.floor(s.stamina) + '% · ' + profile.coins + ' ₵' + (s.cooldown ? ' · X ' + s.cooldown.toFixed(1) : '');
    if (score !== lastScore) {
        el('score').textContent = score;
        lastScore = score;
    }
}
setInterval(hud, 50);
setInterval(() => {
    if (!measuring || !samples)
        return;
    const now = performance.now(), ms = (now - sampleStart) / samples;
    fpsText.textContent = Math.round(1000 / ms) + ' FPS · ' + ms.toFixed(1) + ' ms · Fizik ' + (physicsTime / samples).toFixed(2) + ' ms · CPU çizim ' + (renderTime / samples).toFixed(1) + ' ms · ' + Math.round(calls / samples) + ' çağrı';
    sampleStart = now;
    samples = physicsTime = renderTime = calls = 0;
}, 500);
let last = performance.now(), acc = 0;
function frame(now: number) {
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    battle.tick(dt, status().index, active);
    if (active && battle.alive) {
        const physicsStart = measuring ? performance.now() : 0;
        acc += dt;
        while (acc >= 1 / 90) {
            world.timestep = 1 / 90;
            move(1 / 90, status().busy);
            world.step();
            acc -= 1 / 90;
        }
        if (measuring)
            physicsTime += performance.now() - physicsStart;
        sync();
        update(dt);
        camera.fov = damp(camera.fov, playFov * (1 - (1 - 1 / zoom()) * s.ads) + (s.run ? 5 : 0), 15, dt);
        camera.updateProjectionMatrix();
    }
    if (!quality.selectedIndex && !done && !document.hidden) {
        dirty = true;
        if (++frames === 10)
            since = now;
        if (frames >= 45) {
            done = true;
            const fps = 35000 / Math.max(1, now - since);
            const next = calibrate(automatic, fps);
            if (next !== automatic) {
                automatic = next;
                resize();
            }
            el('gpu').textContent += ' · ' + Math.round(fps) + ' FPS başlangıç';
        }
    }
    if (active || dirty) {
        dirty = false;
        renderer.info.reset();
        const renderStart = measuring ? performance.now() : 0;
        render(active && battle.alive, dt);
        if (measuring && active) {
            if (samples === 0)
                sampleStart = now - dt * 1000;
            samples++;
            calls += renderer.info.render.calls;
            renderTime += performance.now() - renderStart;
        }
    }
    requestAnimationFrame(frame);
}
camera.position.set(9, 2.4, 21);
camera.lookAt(0, 2, 8);
world.step();
requestAnimationFrame(frame);
