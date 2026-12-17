import { db, rpc } from '../online/client';
import { readLocal, saveLocal } from './vault';
export const guns = ['AR • 30', 'BR • 20', 'V9 • 32', 'R-700', 'P • 15'];
export const labels = ['Optik', 'Namlu', 'Alt ray', 'Kaplama', 'Kask / maske', 'Yelek', 'Eldiven', 'Kamuflaj'];
export const choices = [['Gez arpacık', 'Red Dot', 'Holo', '2×', '4×'], ['Standart', 'Susturucu', 'Kompansatör'], ['Standart', 'Lazer', 'Dikey tutamak'], ['Mat siyah', 'Çöl', 'Karbon', 'Pas'], ['Devriye', 'Balistik', 'Gaz maskesi'], ['Kömür', 'Haki', 'Kum'], ['Siyah', 'Taba', 'Gri'], ['Gece', 'Orman', 'Çöl']];
export type Profile = {
    name: string;
    coins: number;
    kills: number;
    deaths: number;
    inventory: string[];
    gear: Record<string, number>;
};
const fresh = (): Profile => ({ name: 'Misafir', coins: 100, kills: 0, deaths: 0, inventory: [], gear: {} });
export let profile = fresh(), uid = '';
export const slot = (g: number, k: number) => (k < 4 ? g : 5) + '-' + k;
export const equipped = (g: number, k: number) => profile.gear[slot(g, k)] || 0;
export const kit = (g: number) => labels.map((_, k) => equipped(g, k));
export const changed = () => window.dispatchEvent(new Event('profile'));
export function notify(message: string) { document.getElementById('notice')!.textContent = message; }
export async function local() {
    uid = '';
    profile = (await readLocal())?.value || fresh();
    changed();
}
export async function refresh() {
    const id = uid;
    if (!id || !db)
        return;
    const { data, error } = await db.from('profiles').select('name,coins,kills,deaths,inventory,gear').eq('id', id).single();
    if (error)
        throw Error(error.message);
    if (uid === id) {
        profile = data;
        changed();
    }
}
export async function login(type: string, name: string, email: string, password: string) {
    if (!db)
        throw Error('Çevrimdışı mod');
    const auth = db.auth;
    if (type === 'local') {
        await auth.signOut({ scope: 'local' });
        return local();
    }
    const result = type === 'guest' ? await auth.signInAnonymously() : type === 'signup' ? await auth.signUp({ email, password }) : type === 'resume' ? await auth.getSession() : await auth.signInWithPassword({ email, password });
    if (result.error)
        throw Error(result.error.message);
    const session = result.data.session;
    if (!session) {
        if (type === 'resume')
            return;
        throw Error('E-posta onayını tamamlayın');
    }
    await rpc('enter_game', { nickname: type === 'resume' ? '' : name.trim().slice(0, 18) });
    uid = session.user.id;
    try {
        await refresh();
    }
    catch (e) {
        await local();
        throw e;
    }
}
export async function equip(g: number, k: number, v: number) {
    const key = slot(g, k), item = key + '-' + v;
    if (uid) {
        await rpc('purchase_item', { item });
        await refresh();
        return;
    }
    if (v && !profile.inventory.includes(item)) {
        if (profile.coins < 25)
            throw Error('Yetersiz bakiye');
        profile.coins -= 25;
        profile.inventory.push(item);
    }
    profile.gear[key] = v;
    changed();
    await saveLocal(profile);
}
export function reward(target: number) {
    if (uid) {
        rpc('award_coins', { target }).then(refresh).catch(e => notify(e.message));
        return;
    }
    profile.coins += 2;
    changed();
    void saveLocal(profile);
}
