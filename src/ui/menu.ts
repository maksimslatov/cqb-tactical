import { db } from '../online/client';
import { battle } from '../online/battle';
import { profile, uid, kit, choices, labels, slot, guns, equip, notify, local, login } from '../profile/store';
import { preview } from './preview';
import { state } from '../player/controller';
export const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const weapon = el('weapon') as HTMLSelectElement;
export const map = el('map') as HTMLSelectElement;
const option = (v: string) => new Option(v);
export const bindings: Record<string, string> = {};
let page = 0;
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
    document.querySelectorAll('article').forEach((a, j) => a.hidden = j !== i);
    document.querySelectorAll('nav button').forEach((b, j) => b.classList.toggle('selected', j === i));
    if (i === 4)
        el('refresh').click();
    draw();
}
function draw() {
    const g = weapon.selectedIndex, v = kit(g);
    el('account').textContent = (uid ? 'BULUT' : 'YEREL') + '  /  ' + profile.name + '   ·   ' + profile.coins + ' ₵  ·  ' + profile.kills + ' K / ' + profile.deaths + ' D';
    for (const id of ['parts', 'shop', 'outfit'])
        el(id).replaceChildren();
    el('stats').textContent = guns[g] + '  /  ' + [34, 48, 25, 100, 38][g] + ' hasar · ' + Math.round(100 * state.weight) + '% yük';
    labels.forEach((name, k) => {
        const l = document.createElement('label'), select = document.createElement('select');
        l.append(name, select);
        el(k < 4 ? 'parts' : 'outfit').append(l);
        choices[k].forEach((title, j) => {
            const owned = !j || profile.inventory.includes(slot(g, k) + '-' + j);
            select.add(option(title + (owned ? '' : ' · 25 ₵')));
            if (!owned)
                button(el('shop'), (k < 4 ? guns[g] : 'Operatör') + '  /  ' + title + '   · 25 ₵', action(async () => { await equip(g, k, j); open(k < 4 ? 1 : 2); notify(title + ' takıldı'); }));
        });
        select.selectedIndex = v[k];
        select.onchange = action(async () => {
            const n = select.selectedIndex;
            select.selectedIndex = v[k];
            if (n && !profile.inventory.includes(slot(g, k) + '-' + n)) {
                open(3);
                notify(titleFor(k, n) + ' için mağazadan satın al');
                return;
            }
            await equip(g, k, n);
        });
    });
    el('auth').hidden = !!uid;
    el('local').textContent = uid ? 'Çıkış yap ve yerel moda dön' : 'Yerel misafir olarak devam et';
    input('reset').disabled = !!battle.room || map.selectedIndex !== 0;
    preview(page, g);
}
const titleFor = (k: number, v: number) => choices[k][v];
export function scoreboard() {
    return 'OPERATÖR            K   D   HP\n' + battle.rows.map(r => r.name.padEnd(18) + ' ' + String(r.kills).padStart(2) + '  ' + String(r.deaths).padStart(2) + '  ' + r.hp).join('\n');
}
function lobby() {
    const r = battle.room;
    el('setup').hidden = !!r;
    el('lobby').hidden = !r;
    input('identity').disabled = !!r;
    input('start').disabled = !!r?.winner;
    el('start').textContent = r ? 'Çatışmaya gir' : 'Tek kişilik / Devam';
    if (r) {
        map.selectedIndex = r.arena;
        el('roster').textContent = r.code + ' · ' + r.mode + ' · ' + battle.online + ' çevrimiçi\n' + map.selectedOptions[0].text + ' · ' + (r.mode === 'DM' ? 15 : 5) + ' öldürme\n' + scoreboard();
    }
    input('reset').disabled = !!r || map.selectedIndex !== 0;
}
export function menu() {
    guns.forEach(n => weapon.add(option(n)));
    ['Oyna', 'Cephanelik', 'Operatör', 'Mağaza', 'Liderlik', 'Ayarlar', 'Hesap'].forEach((n, i) => button(el('nav'), n, () => open(i)));
    for (const id of ['guest', 'signup', 'login', 'local'])
        el(id).onclick = action(async () => {
            if (battle.room)
                throw Error('Önce odadan çıkın');
            if (id !== 'local' || db)
                await login(id, input('nick').value, input('email').value, input('password').value);
            input('password').value = '';
            open(0);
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
    const join = async (code: string) => {
        if (!uid) {
            open(6);
            throw Error('Misafir veya e-posta ile giriş yapın');
        }
        notify('Bağlanıyor…');
        await battle.join(code, map.selectedIndex, input('mode').value);
        notify('Oda hazır');
        lobby();
    };
    el('host').onclick = action(() => join(''));
    el('join').onclick = action(async () => {
        const code = input('code').value.trim().toUpperCase();
        if (!/^[A-F0-9]{6}$/.test(code))
            throw Error('6 karakterli oda kodu girin');
        await join(code);
    });
    el('list').onclick = action(async () => {
        if (!db || !uid) {
            open(6);
            throw Error('Çevrimiçi giriş gerekli');
        }
        const { data, error } = await db.from('lobbies').select('*').is('winner', null).gt('expires', new Date().toISOString()).limit(30);
        if (error)
            throw error;
        el('rooms').replaceChildren();
        for (const r of data)
            button(el('rooms'), r.code + ' · ' + r.mode + ' · ' + map.options[r.arena].text, action(() => join(r.code)));
        notify(data.length + ' açık oda');
    });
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
    open(0);
    lobby();
    window.addEventListener('profile', draw);
    window.addEventListener('battle', lobby);
    weapon.addEventListener('change', draw);
    map.onchange = draw;
    window.addEventListener('resize', () => preview(page, weapon.selectedIndex));
    void local().then(() => db && navigator.onLine ? login('resume', '', '', '') : undefined).catch(() => notify('Yerel mod · Bulut bağlantısı kurulamadı'));
}
