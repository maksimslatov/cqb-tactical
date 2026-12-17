import * as T from 'three';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { scene, camera, V, damp } from '../engine/core';
import { db, rpc } from './client';
import { kit, notify, refresh, uid, choices } from '../profile/store';
import { operator } from '../player/operator';
import { state as s, teleport } from '../player/controller';
import { cover, distance as clearance } from '../player/cover';
import { starts } from '../world/arenas';
import { sound } from '../audio/sound';
type Member = {
    player: string;
    seat: number;
    hp: number;
    kills: number;
    deaths: number;
    name: string;
    ready: string;
};
type Room = {
    code: string;
    arena: number;
    mode: string;
    winner: string | null;
};
type Pose = {
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    lean: number;
    speed?: number;
    phase?: number;
    run?: boolean;
    ads?: number;
    low: boolean;
    dash: boolean;
    gun: number;
    gear: number[];
};
type Peer = {
    model: ReturnType<typeof operator>;
    pose: Pose;
    last: number;
    style: string;
};
const peers = new Map<string, Peer>();
const fail = (e: Error) => notify(e.message);
let channel: RealtimeChannel | undefined, elapsed = 0, lastSpawn = -1, pending = false;
function drop(id: string) {
    const p = peers.get(id);
    if (!p)
        return;
    scene.remove(p.model.root);
    peers.delete(id);
}
function receive(p: Pose) {
    if (!p || typeof p.low !== "boolean" || typeof p.dash !== "boolean" || p.id === uid || !battle.rows.some(r => r.player === p.id) || ![p.x, p.y, p.z, p.yaw, p.pitch, p.lean].every(n => Number.isFinite(n) && Math.abs(n) < 250) || !Number.isInteger(p.gun) || p.gun < 0 || p.gun > 4 || !Array.isArray(p.gear) || p.gear.length !== 8 || !p.gear.every((v, i) => Number.isInteger(v) && choices[i][v]))
        return;
    if ([p.speed, p.phase, p.ads].some(v => v !== undefined && !Number.isFinite(v)))
        return;
    let peer = peers.get(p.id);
    if (!peer) {
        const model = operator();
        scene.add(model.root);
        model.root.rotation.y = p.yaw;
        model.root.position.set(p.x, p.y, p.z);
        peer = { model, pose: p, last: 0, style: '' };
        peers.set(p.id, peer);
    }
    if (p.phase !== undefined && peer.pose.phase !== undefined && Math.floor(p.phase / Math.PI) !== Math.floor(peer.pose.phase / Math.PI) && !p.dash) {
        const d = camera.position.distanceTo(peer.model.root.position);
        if (d < 22)
            sound.step(battle.room?.arena === 1 && p.y > 1.9 ? 'metal' : 'concrete', p.speed ?? 3, p.low, !!p.run, .7 / (1 + .06 * d * d));
    }
    peer.pose = p;
    peer.last = performance.now();
    const style = p.gear.join() + p.gun;
    if (peer.style !== style) {
        peer.model.dress(p.gear, p.gun);
        peer.style = style;
    }
}
function shot(p: {
    id: string;
    end: number[];
    quiet: boolean;
}) {
    const peer = peers.get(p?.id);
    if (!peer || !Array.isArray(p.end) || p.end.length !== 3 || !p.end.every(n => Number.isFinite(n) && Math.abs(n) < 300))
        return;
    const flash = peer.model.flash, origin = flash.getWorldPosition(new V());
    peer.model.fire();
    flash.intensity = p.quiet ? 0 : 6;
    sound.shot(peer.pose.gun, !!p.quiet, Math.min(.82, 5 / Math.max(1, origin.distanceTo(camera.position))));
    const line = new T.Line(new T.BufferGeometry().setFromPoints([origin, new V().fromArray(p.end)]), new T.LineBasicMaterial({ color: 0xfcd889 }));
    scene.add(line);
    setTimeout(() => { scene.remove(line); line.geometry.dispose(); line.material.dispose(); }, 59);
}
const history: T.Vector3[] = [];
function confirm(h: Record<string, any>) {
    const peer = peers.get(h.shooter), path = h.path;
    if (!peer || h.victim !== uid || h.room !== battle.room?.code || !battle.alive || h.life !== battle.me?.deaths || !Array.isArray(path) || path.length !== 6 || !path.every(Number.isFinite))
        return;
    const start = new V().fromArray(path), end = new V().fromArray(path, 3);
    if (peer.model.root.position.distanceTo(start) > 4.5)
        return;
    if (!history.some(p => Math.hypot(p.x - end.x, p.z - end.z) < .94 && end.y > p.y - 1.85 && end.y < p.y + .45))
        return;
    const dir = end.clone().sub(start), length = dir.length();
    if (length < .01 || length > 110 || clearance(start, dir.normalize(), length) < length - .08)
        return;
    void rpc('confirm_hit', { ticket: h.token }).then(sync).catch(fail);
}
function changed() { window.dispatchEvent(new Event('battle')); }
let serial = 0, applied = 0;
async function sync() {
    const code = battle.room?.code;
    if (!code || !db)
        return;
    const seq = ++serial;
    const [{ data, error }, l] = await Promise.all([db.from('members').select('*').eq('room', code).order('kills', { ascending: false }), db.from('lobbies').select('*').eq('code', code).maybeSingle()]);
    if (seq <= applied || battle.room?.code !== code)
        return;
    applied = seq;
    if (error || l.error)
        throw Error((error || l.error)!.message);
    const me = data!.find(m => m.player === uid);
    if (!me || !l.data || (!l.data.winner && Date.parse(l.data.expires) < Date.now())) {
        await battle.leave();
        notify('Oda kapandı');
        document.exitPointerLock();
        return;
    }
    const old = battle.me;
    battle.rows = data!;
    battle.room = l.data;
    battle.me = me;
    for (const id of peers.keys())
        if (!battle.rows.some(m => m.player === id))
            drop(id);
    if (me.hp && lastSpawn !== me.deaths) {
        const list = starts[l.data.arena];
        const [x, z] = list[(me.seat + (l.data.mode === 'DM' ? me.deaths * 3 : 0)) % list.length];
        history.length = 0;
        teleport(x, z);
        lastSpawn = me.deaths;
        window.dispatchEvent(new Event('spawn'));
    }
    if (old && (old.kills !== me.kills || old.deaths !== me.deaths))
        void refresh().catch(fail);
    if (l.data.winner) {
        if (document.pointerLockElement)
            document.exitPointerLock();
        notify('Kazanan · ' + data!.find(m => m.player === l.data.winner)?.name);
    }
    changed();
}
let timer = 0;
function resync() {
    if (!timer)
        timer = window.setTimeout(() => { timer = 0; void sync().catch(fail); }, 80);
}
export const battle = {
    room: null as Room | null, rows: [] as Member[], me: null as Member | null,
    get alive() { return !this.room || !!(this.me?.hp && !this.room.winner); },
    async join(invite: string, stage: number, kind: string) {
        if (!uid || !db)
            throw Error('Önce çevrimiçi giriş yapın');
        if (this.room)
            await this.leave();
        const result = await rpc('enter_room', { invite, stage, kind });
        const room: Room = Array.isArray(result) ? result[0] : result;
        this.room = room;
        try {
            window.dispatchEvent(new Event('arena'));
            await db.realtime.setAuth();
            channel = db.channel('saha:' + room.code, { config: { private: true, presence: { key: uid } } })
                .on('broadcast', { event: 'pose' }, ({ payload }) => receive(payload))
                .on('broadcast', { event: 'shot' }, ({ payload }) => shot(payload))
                .on('presence', { event: 'sync' }, () => { changed(); resync(); })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'hit_requests', filter: 'victim=eq.' + uid }, event => confirm(event.new))
                .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: 'room=eq.' + room.code }, resync)
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lobbies', filter: 'code=eq.' + room.code }, resync);
            await new Promise<void>((ok, no) => {
                const timeout = setTimeout(() => no(Error('Realtime zaman aşımı')), 12000);
                channel!.subscribe(status => {
                    if (status === 'SUBSCRIBED') {
                        clearTimeout(timeout);
                        void channel?.track({ id: uid });
                        ok();
                    }
                    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                        clearTimeout(timeout);
                        no(Error('Realtime bağlantı hatası'));
                    }
                });
            });
            await sync();
            changed();
        }
        catch (e) {
            await this.leave();
            throw e;
        }
    },
    async leave() {
        const old = channel;
        channel = undefined;
        lastSpawn = -1;
        applied = ++serial;
        this.room = null;
        this.rows = [];
        this.me = null;
        for (const id of peers.keys())
            drop(id);
        changed();
        if (old)
            void db?.removeChannel(old);
        if (uid)
            await rpc('exit_game').catch(fail);
    },
    get online() { return Object.keys(channel?.presenceState() || {}).length; },
    tick(dt: number, gun: number, active: boolean) {
        if (!this.room || !channel)
            return;
        elapsed += dt;
        if (elapsed >= (active ? .08 : .35) && this.alive && this.me) {
            elapsed = 0;
            history.push(camera.position.clone());
            if (history.length > 10)
                history.shift();
            const { x, y, z } = camera.position;
            void channel.send({ type: 'broadcast', event: 'pose', payload: { id: uid, x: s.feet.x, y: s.feet.y + 1.51, z: s.feet.z, yaw: Math.atan2(Math.sin(s.yaw), Math.cos(s.yaw)), pitch: s.pitch, lean: s.lean, speed: s.speed, run: s.run, phase: s.phase, ads: s.ads, low: s.crouch, dash: !!s.dash, gun, gear: kit(gun) } });
        }
        if (this.me && !this.me.hp && !pending && !this.room.winner && Date.parse(this.me.ready) < Date.now()) {
            pending = true;
            rpc('respawn').then(sync).catch(fail).finally(() => { setTimeout(() => pending = false, 500); });
        }
        for (const [id, { model: m, pose: p, last }] of peers) {
            const row = this.rows.find(r => r.player === id);
            m.root.visible = !!row?.hp && performance.now() - last < 3000;
            const target = new V(p.x, p.y, p.z);
            const travel = Math.hypot(p.x - m.root.position.x, p.z - m.root.position.z) * 12;
            target.y -= m.animate(p, dt, travel);
            const snap = m.root.position.distanceTo(target) > 4;
            m.root.position.lerp(target, snap ? 1 : 1 - Math.exp(-dt * (p.dash ? 30 : 18)));
            m.flash.intensity *= Math.exp(-dt * 36);
        }
    },
    fire(origin: T.Vector3, dir: T.Vector3, end: T.Vector3, gun: number, quiet: boolean) {
        if (!this.room || !channel || !this.alive)
            return false;
        const cast = new T.Raycaster(origin, dir, 0, end.distanceTo(origin));
        let victim: Member | undefined;
        for (const [id, peer] of peers) {
            if (!peer.model.root.visible)
                continue;
            const hit = cast.intersectObject(peer.model.root, true)[0];
            if (hit && hit.distance < cast.far) {
                cast.far = hit.distance;
                end.copy(hit.point);
                victim = this.rows.find(m => m.player === id);
            }
        }
        void channel.send({ type: 'broadcast', event: 'shot', payload: { id: uid, end: end.toArray(), quiet } });
        if (victim)
            void rpc('report_hit', { victim_id: victim.player, gun, incarnation: victim.deaths, trajectory: [...origin.toArray(), ...end.toArray()] }).catch(fail);
        return !!victim;
    }
};
setInterval(() => {
    if (battle.room)
        resync();
}, 4500);
setInterval(() => {
    if (battle.room && !battle.room.winner)
        void rpc('pulse').catch(fail);
}, 20000);
