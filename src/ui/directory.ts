import { db } from '../online/client';
import { battle } from '../online/battle';
import { localRooms, pruneLocal } from '../online/local';
import { uid, profile } from '../profile/store';
import type { RealtimeChannel } from '@supabase/supabase-js';
type Listing = {
    code: string;
    owner: string;
    count: number;
    mode: string;
    arena: number;
};
const el = (id: string) => document.getElementById(id)!;
const maps = ['Antrenman', 'Hangar 1v1', 'Endüstriyel DM'];
let ready = false, visible = false, channel: RealtimeChannel | undefined, session = '', version = 0, timer = 0, ad = '';
let enter: (code: string) => void;
function display(rows: Listing[]) {
    const body = el('rooms');
    body.replaceChildren();
    for (const room of rows) {
        const row = document.createElement('tr'), btn = document.createElement('button');
        const capacity = room.mode === 'DM' ? 8 : 2;
        btn.textContent = room.count >= capacity ? 'DOLU' : 'GİRİŞ YAP';
        btn.disabled = room.count >= capacity;
        btn.onclick = () => enter(room.code);
        row.insertCell().append(btn);
        for (const field of [room.code, room.owner, maps[room.arena], room.mode, room.count + '/' + capacity])
            row.insertCell().textContent = field;
        body.append(row);
    }
    el('roomStatus').textContent = (uid ? 'Çevrimiçi' : 'Yerel · aynı tarayıcı sekmeleri') + '  /  ' + (rows.length ? rows.length + ' oda' : 'Açık oda yok');
}
async function refresh() {
    if (!visible || battle.room)
        return;
    const id = ++version;
    if (!uid || !db) {
        display(localRooms());
        return;
    }
    try {
        const { data, error } = await db.from('lobbies').select('host,code,arena,mode').is('winner', null).gt('expires', new Date().toISOString()).limit(100);
        if (id !== version || !visible || battle.room)
            return;
        if (error)
            throw error;
        const live = channel?.presenceState<Listing>() ?? {};
        const rows: Listing[] = [];
        for (const room of data) {
            const ad = live[room.host]?.find(p => p.code === room.code && Number.isInteger(p.count) && p.count > 0 && typeof p.owner === 'string');
            if (ad)
                rows.push({ ...room, owner: ad.owner.slice(0, 18), count: ad.count });
        }
        display(rows);
    }
    catch {
        if (id === version)
            el('roomStatus').textContent = 'Bağlantı bekleniyor · otomatik yenilenecek';
    }
}
function soon() {
    clearTimeout(timer);
    timer = window.setTimeout(refresh, 140);
}
function publish() {
    const room = battle.room;
    if (!channel || !ready)
        return;
    const next = room?.host === uid ? JSON.stringify({ code: room.code, owner: profile.name, count: battle.rows.length }) : '';
    if (ad === next)
        return;
    ad = next;
    if (next)
        void channel.track(JSON.parse(next));
    else
        void channel.untrack();
}
function connect() {
    if (session === uid)
        return;
    if (channel)
        void db?.removeChannel(channel);
    ready = false;
    session = uid;
    ad = '';
    channel = undefined;
    version++;
    if (!db || !uid)
        return;
    const feed = db.channel('saha-directory-v1', { config: { presence: { key: uid } } });
    channel = feed;
    feed.on('presence', { event: 'sync' }, soon)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lobbies' }, soon)
        .subscribe(state => { if (feed !== channel)
        return; ready = state === 'SUBSCRIBED'; if (ready) {
        ad = '';
        publish();
        soon();
    } });
}
export function browser(show: boolean) {
    visible = show;
    version++;
    if (show) {
        connect();
        void refresh();
    }
}
export function directory(join: (code: string) => void) {
    enter = join;
    window.addEventListener('profile', () => { connect(); soon(); });
    window.addEventListener('battle', () => { publish(); soon(); });
    window.addEventListener('storage', soon);
    el('list').onclick = () => void refresh();
    setInterval(refresh, 7000);
    setInterval(() => { if (visible && !uid)
        void pruneLocal(); }, 30000);
}
