import { snapshot } from '../online/local';
import { browser, directory } from './directory';
import { db } from '../online/client';
import { battle } from '../online/battle';
import { profile, uid, linked, guest, guns, notify, local, login } from '../profile/store';
import { workshop } from './workshop';
export const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const weapon = el('weapon') as HTMLSelectElement;
export const map = el('map') as HTMLSelectElement;
const option = (v: string) => new Option(v);
export const bindings: Record<string, string> = {};
let page = 0;
let busy = false;
export const intent = { pendingRoomCode: "" };
function action(fn: () => Promise<unknown>) {
    let busy = false;
    return async () => {
        if (busy)
            return;
        busy = true;
        try {
            await fn();
        }
        catch (e) {
            notify((e as Error).message);
        }
        finally {
            busy = false;
        }
    };
}
function button(parent: HTMLElement, text: string, on: () => void) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = on;
    parent.append(b);
    return b;
}
function open(i: number) {
    page = i;
    browser(i === 0);
    document.querySelectorAll('article').forEach((a, j) => a.hidden = j !== i);
    el('back').hidden = i === 3;
    el('menu').classList.toggle('home', i === 3);
    notify('');
    if (i === 4)
        el('refresh').click();
    draw();
}
function draw() {
    el('account').textContent = (uid ? 'BULUT' : 'YEREL') + '  /  ' + profile.name + '   ·   ' + profile.coins + ' ₵  ·  ' + profile.kills + ' K / ' + profile.deaths + ' D';
    workshop(page, weapon.selectedIndex);
    el('fast').hidden = !!uid || !!battle.room;
    el('auth').hidden = !!uid;
    el('local').textContent = uid ? 'Çıkış yap ve yerel moda dön' : 'Yerel misafir olarak devam et';
    input('reset').disabled = !!battle.room || map.selectedIndex !== 0;
}
export function scoreboard() {
    return 'OPERATÖR            K   D   HP\n' + battle.rows.map(r => r.name.padEnd(18) + ' ' + String(r.kills).padStart(2) + '  ' + String(r.deaths).padStart(2) + '  ' + r.hp).join('\n');
}
function lobby() {
    const r = battle.room;
    el('fast').hidden = !!uid || !!r;
    el('setup').hidden = !!r;
    el('lobby').hidden = !r;
    input('identity').disabled = !!r;
    input('start').disabled = !!r && (!battle.me || !!r.winner);
    el('start').textContent = r?.winner ? 'Maç tamamlandı' : 'Çatışmaya gir';
    if (r) {
        map.selectedIndex = r.arena;
        el('roster').textContent = r.code + ' · ' + r.mode + ' · ' + battle.online + ' çevrimiçi\n' + map.selectedOptions[0].text + ' · ' + (r.mode === 'DM' ? 15 : 5) + ' öldürme\n' + scoreboard();
    }
    input('reset').disabled = !!r || map.selectedIndex !== 0;
}
export function menu() {
    guns.forEach(n => weapon.add(option(n)));
    const solo = button(el('nav'), 'TEK KİŞİLİK', () => {
        if (battle.room) {
            open(0);
            notify('Poligona geçmek için önce odadan çıkın');
            return;
        }
        map.selectedIndex = 0;
        el('start').click();
    });
    solo.title = 'Poligon';
    ['ÇOK OYUNCULU', 'SİLAH ÖZELLEŞTİRME', 'OPERATÖR', 'LİDERLİK TABLOSU', 'AYARLAR'].forEach((n, i) => button(el('nav'), n, () => open([0, 1, 2, 4, 5][i])));
    el('back').onclick = () => open(page === 6 ? 0 : 3);
    document.addEventListener('pointerlockchange', () => {
        if (!document.pointerLockElement && !busy)
            open(battle.room || intent.pendingRoomCode || page === 0 ? 0 : 3);
    });
    document.addEventListener('keydown', e => {
        if (!busy && e.key === 'Escape' && !document.pointerLockElement && !document.querySelector('dialog[open]'))
            open(3);
    });
    el('fast').onclick = () => el('guest').click();
    for (const id of ['guest', 'signup', 'login', 'local'])
        el(id).onclick = action(async () => {
            if (battle.room)
                throw Error('Önce odadan çıkın');
            if (id === 'guest') {
                if (busy)
                    return;
                intent.pendingRoomCode = input('code').value.trim().toUpperCase();
                void login('guest');
                open(0);
                if (intent.pendingRoomCode)
                    void join(intent.pendingRoomCode);
                return;
            }
            if (id !== 'local' || db)
                await login(id, input('nick').value, input('email').value, input('password').value);
            input('password').value = '';
            open(0);
            if (uid && intent.pendingRoomCode)
                void join(intent.pendingRoomCode);
            else
                notify('Oturum hazır');
        });
    el('identity').onclick = () => open(6);
    el('refresh').onclick = action(async () => {
        if (!db || !uid)
            throw Error('Çevrimiçi giriş gerekli');
        const { data, error } = await db.from('leaderboard').select('*').order('kills', { ascending: false }).limit(30);
        if (error)
            throw error;
        el('leaders').textContent = 'OPERATÖR           K / D / GALİBİYET\n' + data.map(p => p.name.padEnd(18) + ' ' + p.kills + ' / ' + p.deaths + ' / ' + p.wins).join('\n');
    });
    async function join(code: string) {
        if (busy || battle.room)
            return;
        intent.pendingRoomCode = code;
        if (code && !/^(?:P[A-Z0-9]{5}|[0-9A-F]{6})$/.test(code)) {
            notify('6 karakterli oda kodu girin');
            return;
        }
        busy = true;
        const setup = el('setup');
        setup.inert = true;
        input('identity').disabled = input('fast').disabled = input('back').disabled = true;
        notify('Bağlanıyor…');
        if (code)
            window.dispatchEvent(new Event('prejoin'));
        try {
            if (!uid && !guest)
                void login('guest');
            const ranked = code ? (!code.startsWith('P') && !snapshot(code)) : input('ranked').checked;
            if (ranked && !uid) {
                await linked();
                if (!uid)
                    throw Error('Bu oda bulut hesabı gerektiriyor. Oda kodun korundu.');
            }
            await battle.join(intent.pendingRoomCode, map.selectedIndex, input('mode').value, !ranked);
            intent.pendingRoomCode = '';
            input('code').value = '';
            lobby();
            notify(code ? 'Odaya katıldın' : battle.transport === 'local' ? 'Yerel oda · aynı tarayıcı sekmeleri' : 'Oda hazır');
            if (code)
                window.dispatchEvent(new Event('joined'));
        }
        catch (e) {
            window.dispatchEvent(new Event('joinfailed'));
            const message = (e as Error).message;
            notify(message.includes('no rows') ? 'Oda kapandı veya kod geçersiz' : message);
        }
        finally {
            busy = false;
            setup.inert = false;
            input('identity').disabled = !!battle.room;
            input('fast').disabled = input('back').disabled = false;
        }
    }
    directory(join);
    input('code').oninput = () => { intent.pendingRoomCode = input('code').value.trim().toUpperCase(); };
    el('host').onclick = () => join('');
    el('join').onclick = () => {
        const code = input('code').value.trim().toUpperCase();
        if (!code) {
            notify('6 karakterli oda kodu girin');
            return;
        }
        void join(code);
    };
    el('copy').onclick = action(async () => { await navigator.clipboard.writeText(battle.room!.code); notify('Kopyalandı'); });
    el('leave').onclick = action(async () => { await battle.leave(); notify('Odadan ayrıldın'); });
    const commands = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyX', 'KeyC', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'ShiftLeft', 'Space', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
    const names = ['İleri', 'Geri', 'Sol', 'Sağ', 'Hamle', 'Çömel', 'Sol eğil', 'Sağ eğil', 'Doldur', 'Fener', 'Koş', 'Zıpla', ...guns];
    function bind() {
        el('bindings').replaceChildren();
        commands.forEach((key, j) => {
            const l = document.createElement('label');
            l.append(names[j]);
            el('bindings').append(l);
            const b = button(l, bindings[key], () => {
                b.textContent = 'Tuşa bas…';
                window.addEventListener('keydown', e => {
                    e.preventDefault();
                    const old = commands.find(k => bindings[k] === e.code);
                    if (!['Escape', 'Tab'].includes(e.code)) {
                        if (old)
                            bindings[old] = bindings[key];
                        bindings[key] = e.code;
                        try {
                            localStorage.setItem('bind', JSON.stringify(bindings));
                        }
                        catch { }
                    }
                    bind();
                }, { once: true });
            });
        });
    }
    commands.forEach(k => bindings[k] = k);
    try {
        Object.assign(bindings, JSON.parse(localStorage.getItem('bind') || '{}'));
    }
    catch { }
    bind();
    open(3);
    lobby();
    window.addEventListener('profile', draw);
    window.addEventListener('battle', lobby);
    weapon.addEventListener('change', draw);
    map.onchange = draw;
    void local().then(current => current && db && navigator.onLine ? login('resume', '', '', '') : undefined).catch(() => notify('Yerel mod · Bulut bağlantısı kurulamadı'));
}
