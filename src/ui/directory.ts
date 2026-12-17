import { db } from '../online/client';
import { battle } from '../online/battle';
import { localRooms, peerId, pruneLocal } from '../online/local';
import { uid, profile } from '../profile/store';
import type { RealtimeChannel } from '@supabase/supabase-js';
type Listing = {
    code: string;
    owner: string;
    count: number;
    mode: string;
    arena: number;
};
type Ad = {
    roomCode: string;
    hostName: string;
    mapName: string;
    mode: string;
    playerCount: number;
    maxPlayers: number;
    createdAt: number;
};
const el = (id: string) => document.getElementById(id)!;
const maps = ['Antrenman', 'Hangar 1v1', 'Endüstriyel DM'];
let visible = false, ready = false, feed: RealtimeChannel | undefined, version = 0, timer = 0, last = '';
let enter: (code: string) => void;
let records: (Listing & {
    until: number;
})[] = [];
let mirrored = '';
const leases = new Map<string, string>();
function render() {
    if (!visible || battle.room)
        return;
    const merged = new Map<string, Listing>();
    for (const row of records)
        if (row.until > Date.now())
            merged.set(row.code, row);
    for (const group of Object.values(feed?.presenceState<Ad>() ?? {})) {
        for (const item of group) {
            const arena = maps.indexOf(item.mapName);
            if (!/^(P[A-Z0-9]{5}|[A-F0-9]{6})$/.test(item.roomCode) || arena < 0 || !['DM', '1v1'].includes(item.mode) || !Number.isInteger(item.playerCount) || item.playerCount < 1 || item.playerCount > (item.mode === 'DM' ? 8 : 2) || typeof item.hostName !== 'string')
                continue;
            merged.set(item.roomCode, { code: item.roomCode, owner: item.hostName.slice(0, 18), count: item.playerCount, arena, mode: item.mode });
        }
    }
    for (const room of localRooms())
        merged.set(room.code, room);
    const body = el('rooms');
    body.replaceChildren();
    for (const room of merged.values()) {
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
    el('roomStatus').textContent = (ready ? 'Canlı' : db ? 'Oda dizini' : 'Yerel') + ' / ' + (merged.size ? merged.size + ' oda' : 'Açık oda yok');
}
async function refresh() {
    if (!visible || battle.room)
        return;
    render();
    if (!db)
        return;
    const id = ++version;
    try {
        const { data, error } = await db.from('lobbies').select('*').is('winner', null).gt('expires', new Date().toISOString()).limit(100);
        if (id !== version || error)
            return;
        records = (data ?? []).filter(r => r.player_count !== 0 && maps[r.arena] && /^(P[A-Z0-9]{5}|[A-F0-9]{6})$/.test(r.code)).map(r => ({ until: Date.parse(r.expires) || Date.now() + 55000, code: r.code, owner: r.host_name || 'Operatör', arena: r.arena, mode: r.mode, count: r.player_count ?? 1 }));
        render();
    }
    catch { /* Presence stays available even when PostgREST is offline. */ }
}
function soon() {
    clearTimeout(timer);
    timer = window.setTimeout(refresh, 120);
}
let writing = Promise.resolve();
function mirror(code: string, count: number) {
    if (!db?.rpc)
        return;
    const client = db;
    const secret = leases.get(code) ?? Array.from(crypto.getRandomValues(new Uint8Array(32)), v => v.toString(16).padStart(2, '0')).join('');
    if (count)
        leases.set(code, secret);
    else
        leases.delete(code);
    const args = { invite: code, secret, owner_name: profile.name, stage: battle.room?.arena ?? 0, kind: battle.room?.mode ?? 'DM', players: count };
    writing = writing.then(async () => { await client.rpc('publish_open', args); }).catch(() => { });
}
function publish(pulse = false) {
    const room = battle.room;
    const host = battle.isHost && room && !room.winner && battle.transport !== 'local' && battle.rows.length;
    const ad: Ad | undefined = host ? { roomCode: room.code, hostName: profile.name, mapName: maps[room.arena], mode: room.mode, playerCount: battle.rows.length, maxPlayers: room.mode === 'DM' ? 8 : 2, createdAt: room.createdAt ?? created } : undefined;
    for (const code of leases.keys())
        if (code !== ad?.roomCode)
            mirror(code, 0);
    const next = ad ? JSON.stringify(ad) : '';
    if (ad?.roomCode.startsWith('P') && (pulse || next !== mirrored))
        mirror(ad.roomCode, ad.playerCount);
    mirrored = next;
    if (!ready || !feed || next === last)
        return;
    last = next;
    const request = ad ? feed.track(ad) : feed.untrack();
    void request.then(status => { if (status !== 'ok' && last === next)
        last = ''; }).catch(() => { last = ''; });
}
let created = Date.now();
function connect() {
    if (!db || feed)
        return;
    feed = db.channel('saha07:public-lobbies', { config: { presence: { key: peerId } } });
    feed.on('presence', { event: 'sync' }, render).subscribe(state => {
        ready = state === 'SUBSCRIBED';
        if (ready) {
            last = '';
            publish();
            render();
        }
    });
    // A failed Postgres subscription must not take down Presence.
    db.channel('saha07:lobby-changes').on('postgres_changes', { event: '*', schema: 'public', table: 'lobbies' }, soon).subscribe(() => { });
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
    window.addEventListener('profile', () => { publish(); soon(); });
    window.addEventListener('battle', () => { if (!battle.room)
        created = Date.now(); publish(); soon(); });
    window.addEventListener('storage', render);
    el('list').onclick = () => void refresh();
    connect();
    setInterval(refresh, 7000);
    setInterval(() => { publish(true); if (visible && !uid)
        void pruneLocal(); }, 20000);
}
