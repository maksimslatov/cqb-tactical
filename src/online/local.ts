// Same-origin guests never use cloud identities, scores or currency.
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
export const peerId = randomId();
const key = 'saha07.rooms.1';
type Seat = {
    player: string;
    seat: number;
    name: string;
    kills: number;
    deaths: number;
    hp: number;
    ready: string;
    seen: number;
};
type Room = {
    code: string;
    arena: number;
    mode: string;
    host: string;
    winner: string | null;
    expires: string;
    rows: Seat[];
};
type Rooms = Record<string, Room>;
const memory: Rooms = {};
function read(): Rooms {
    let rooms = memory;
    try {
        const raw = localStorage.getItem(key);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
                rooms = parsed;
        }
        else if (!Object.keys(memory).length)
            rooms = {};
    }
    catch { }
    for (const [code, room] of Object.entries(rooms)) {
        if (!room || room.code !== code || !Array.isArray(room.rows) || !Number.isInteger(room.arena) || room.arena < 0 || room.arena > 2) {
            delete rooms[code];
            continue;
        }
        room.rows = room.rows.filter(r => r && r.seen > Date.now() - 60000);
        if (!room.rows.some(r => r.player === room.host))
            delete rooms[room.code];
    }
    return rooms;
}
async function transact<T>(fn: (rooms: Rooms) => T) {
    function run() {
        const rooms = read(), result = fn(rooms);
        try {
            localStorage.setItem(key, JSON.stringify(rooms));
        }
        catch {
            Object.assign(memory, rooms);
        }
        return result;
    }
    if (!navigator.locks)
        return run();
    const result = await navigator.locks.request(key, () => { try {
        return { value: run() };
    }
    catch (error) {
        return { error };
    } });
    if ("error" in result)
        throw result.error;
    return result.value;
}
export const pruneLocal = () => transact(() => { });
export const localRooms = () => Object.values(read()).filter(r => !r.winner).map(r => ({ ...r, count: r.rows.length, owner: r.rows.find(m => m.player === r.host)!.name }));
export const snapshot = (code: string) => read()[code];
export async function localEnter(invite: string, arena: number, mode: string, name: string) {
    return transact(rooms => {
        let code = invite;
        if (!invite) {
            do {
                code = randomId().slice(0, 6).toUpperCase();
            } while (rooms[code]);
            rooms[code] = { code, arena, mode, host: peerId, expires: new Date(Date.now() + 60000).toISOString(), winner: null, rows: [] };
        }
        const room = rooms[code];
        if (!room || room.winner)
            throw Error('Yerel oda bulunamadı');
        room.rows = room.rows.filter(m => m.player !== peerId);
        let seat = 0;
        while (room.rows.some(m => m.seat === seat))
            seat++;
        if (seat >= (room.mode === 'DM' ? 8 : 2))
            throw Error('Oda dolu');
        room.rows.push({ player: peerId, seat, name, hp: 100, kills: 0, deaths: 0, seen: Date.now(), ready: new Date().toISOString() });
        return room;
    });
}
export function localEvent(code: string, action: string, victim = '', weapon = 0, life = 0) {
    return transact(rooms => {
        const room = rooms[code], me = room?.rows.find(r => r.player === peerId);
        if (!me)
            return;
        if (action === 'exit') {
            if (room.host === peerId)
                delete rooms[code];
            else
                room.rows = room.rows.filter(m => m !== me);
            return;
        }
        me.seen = Date.now();
        if (room.host === peerId)
            room.expires = new Date(Date.now() + 60000).toISOString();
        if (action === 'respawn' && !me.hp && Date.parse(me.ready) <= Date.now())
            me.hp = 100;
        const target = room.rows.find(m => m.player === victim);
        if (action !== 'hit' || room.winner || !me.hp || !target?.hp || target.deaths !== life)
            return;
        target.hp = Math.max(0, target.hp - [34, 48, 25, 100, 38][weapon]);
        if (!target.hp) {
            target.deaths++;
            target.ready = new Date(Date.now() + 3000).toISOString();
            if (++me.kills >= (room.mode === 'DM' ? 15 : 5))
                room.winner = peerId;
        }
    });
}
export function localChannel(code: string, onMessage: (event: string, data: any) => void) {
    const bus = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(key + code);
    if (bus)
        bus.onmessage = e => onMessage(e.data.event, e.data.payload);
    return { send: (msg: unknown) => bus?.postMessage(msg), close: () => bus?.close(), presenceState: () => snapshot(code)?.rows || [] };
}
