// Unranked transport. Public messages never grant persistent stats or currency.
import { db } from './client';
import { peerId } from './local';
type Seat = {
    player: string;
    name: string;
    seat: number;
    hp: number;
    kills: number;
    deaths: number;
    ready: string;
};
export type OpenRoom = {
    host: string;
    code: string;
    arena: number;
    mode: string;
    winner: string | null;
    expires: string;
    rows: Seat[];
    createdAt: number;
};
type Message = {
    type: string;
    id: string;
    name?: string;
    target?: string;
    weapon?: number;
    life?: number;
    room?: OpenRoom;
};
export const makeCode = () => 'P' + Array.from(crypto.getRandomValues(new Uint8Array(5)), v => (v % 36).toString(36)).join('').toUpperCase();
const limit = (mode: string) => mode === 'DM' ? 8 : 2;
export function accept(room: OpenRoom, id: string, name: string) {
    if (room.rows.some(r => r.player === id))
        return true;
    if (room.winner || room.rows.length >= limit(room.mode))
        return false;
    let seat = 0;
    while (room.rows.some(r => r.seat === seat))
        seat++;
    room.rows.push({ player: id, name: name.slice(0, 18), seat, hp: 100, kills: 0, deaths: 0, ready: new Date().toISOString() });
    return true;
}
function valid(r: OpenRoom, code: string) {
    return r.code === code && Number.isInteger(r.arena) && r.arena >= 0 && r.arena < 3 && ['DM', '1v1'].includes(r.mode) && Array.isArray(r.rows) && r.rows.length <= limit(r.mode) && r.rows.every(m => m && typeof m.name === 'string' && typeof m.player === 'string' && Number.isInteger(m.seat) && m.seat >= 0 && m.seat < limit(r.mode) && Number.isInteger(m.hp) && m.hp >= 0 && m.hp <= 100);
}
export async function openRoom(invite: string, arena: number, mode: string, name: string, receive: (event: string, p: any) => void, change: () => void, end: () => void) {
    if (!db)
        throw Error('Realtime yok');
    const client = db, host = !invite, code = invite || makeCode();
    const feed = client.channel('saha07:open:' + code);
    const now = Date.now();
    const seen = new Map<string, number>(), lastShot = new Map<string, number>();
    let room: OpenRoom = { host: host ? peerId : '', code, arena, mode, winner: null, createdAt: now, expires: new Date(now + 60000).toISOString(), rows: [] };
    let connected = false, closed = false, last = now;
    const send = (payload: Message) => feed.send({ type: 'broadcast', event: 'control', payload });
    const publish = () => {
        room.expires = new Date(Date.now() + 60000).toISOString();
        void send({ type: 'state', id: peerId, room });
        if (connected)
            change();
    };
    let resolve!: () => void, reject!: (e: Error) => void;
    const ready = new Promise<void>((ok, no) => { resolve = ok; reject = no; });
    const join = () => void send({ type: 'join', id: peerId, name });
    function control(m: Message) {
        if (closed || !m || typeof m.id !== 'string' || m.id === peerId)
            return;
        if (!host) {
            if (room.host && m.id !== room.host)
                return;
            if (m.type === 'full' && m.target === peerId) {
                reject(Error('Oda dolu'));
                return;
            }
            if (m.type === 'closed' && connected) {
                end();
                return;
            }
            if (m.type !== 'state' || !m.room || m.id !== m.room.host || !valid(m.room, code))
                return;
            if (!m.room.rows.some(r => r.player === peerId)) {
                if (connected)
                    join();
                return;
            }
            room = m.room;
            last = Date.now();
            if (connected)
                change();
            else
                resolve();
            return;
        }
        if (m.type === 'join' && typeof m.name === 'string') {
            if (!accept(room, m.id, m.name)) {
                void send({ type: 'full', id: peerId, target: m.id });
                return;
            }
            seen.set(m.id, Date.now());
            publish();
            return;
        }
        const member = room.rows.find(r => r.player === m.id);
        if (!member)
            return;
        seen.set(m.id, Date.now());
        if (m.type === 'leave') {
            room.rows = room.rows.filter(r => r !== member);
            seen.delete(m.id);
            publish();
        }
        if (m.type === 'hit')
            hit(m.id, m.target!, m.weapon!, m.life!);
    }
    function hit(id: string, target: string, gun: number, life: number) {
        if (!host) {
            void send({ type: 'hit', id: peerId, target, weapon: gun, life });
            return;
        }
        const a = room.rows.find(r => r.player === id), b = room.rows.find(r => r.player === target);
        if (room.winner || !a?.hp || !b?.hp || a === b || b.deaths !== life || !Number.isInteger(gun) || gun < 0 || gun > 4)
            return;
        const t = Date.now();
        if (t - (lastShot.get(id) || 0) < [65, 100, 45, 950, 140][gun])
            return;
        lastShot.set(id, t);
        b.hp = Math.max(0, b.hp - [34, 48, 25, 100, 38][gun]);
        if (!b.hp) {
            b.deaths++;
            b.ready = new Date(t + 3000).toISOString();
            if (++a.kills >= (mode === 'DM' ? 15 : 5))
                room.winner = id;
        }
        publish();
    }
    const timeout = setTimeout(() => reject(Error('Oda yanıt vermedi')), 6000);
    const beat = setInterval(() => {
        if (!host) {
            if (!connected)
                join();
            else if (Date.now() - last > 15000)
                end();
            else
                void send({ type: 'heartbeat', id: peerId });
            return;
        }
        if (!connected)
            return;
        room.rows = room.rows.filter(m => m.player === peerId || Date.now() - (seen.get(m.player) || 0) < 15000);
        for (const m of room.rows)
            if (!m.hp && Date.parse(m.ready) <= Date.now())
                m.hp = 100;
        publish();
    }, 1250);
    function close() {
        if (closed)
            return;
        closed = true;
        clearInterval(beat);
        clearTimeout(timeout);
        if (connected)
            void send({ type: host ? 'closed' : 'leave', id: peerId }).finally(() => client.removeChannel(feed));
        else
            void client.removeChannel(feed);
    }
    try {
        feed.on('broadcast', { event: 'control' }, ({ payload }) => control(payload))
            .on('broadcast', { event: 'pose' }, ({ payload }) => receive('pose', payload))
            .on('broadcast', { event: 'shot' }, ({ payload }) => receive('shot', payload))
            .subscribe(status => {
            if (status === 'SUBSCRIBED') {
                if (host) {
                    accept(room, peerId, name);
                    resolve();
                }
                else
                    join();
            }
            else if (!connected && status !== 'CLOSED')
                reject(Error('Realtime bağlantısı kurulamadı'));
        });
        await ready;
        connected = true;
        clearTimeout(timeout);
        return { snapshot: () => room, hit: (target: string, gun: number, life: number) => hit(peerId, target, gun, life), transport: { send: (msg: {
                    type: 'broadcast';
                    event: string;
                    payload: any;
                }) => feed.send(msg), close, presenceState: () => room.rows } };
    }
    catch (e) {
        close();
        throw e;
    }
}
