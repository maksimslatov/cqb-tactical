const enc = new TextEncoder();
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (a: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(a)));
const decode = (x: string) => Uint8Array.from(atob(x), c => c.charCodeAt(0));
const tag = 'saha07.v2';
async function keys(salt: Uint8Array<ArrayBuffer>) {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(tag, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('keys');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const fallback = await crypto.subtle.importKey('raw', bytes(32), 'HKDF', false, ['deriveKey']);
    const key = await new Promise<CryptoKey>((resolve, reject) => {
        const store = db.transaction('keys', 'readwrite').objectStore('keys'), req = store.get(tag);
        req.onsuccess = () => {
            if (!req.result)
                store.put(fallback, tag);
            resolve(req.result || fallback);
        };
        req.onerror = () => reject(req.error);
    });
    db.close();
    const derive = (info: string, alg: AesKeyGenParams | HmacKeyGenParams, uses: KeyUsage[]) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info) }, key, alg, false, uses);
    return Promise.all([derive('cipher', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']), derive('signature', { name: 'HMAC', hash: 'SHA-256' }, ['sign', 'verify'])]);
}
export async function readLocal() {
    try {
        const raw = localStorage.getItem(tag);
        if (!raw)
            return;
        const [salt, iv, data, sig] = raw.split('.');
        const [aes, mac] = await keys(decode(salt));
        if (!await crypto.subtle.verify('HMAC', mac, decode(sig), enc.encode([salt, iv, data].join('.'))))
            throw Error();
        const result = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, aes, decode(data))));
        if (result.rev < Number(sessionStorage.getItem(tag) || 0))
            throw Error();
        return result;
    }
    catch {
        try {
            localStorage.removeItem(tag);
            sessionStorage.removeItem(tag);
        }
        catch { }
    }
}
let queue = Promise.resolve();
export function saveLocal(value: unknown) {
    const rev = Date.now(), plain = enc.encode(JSON.stringify({ value, rev }));
    queue = queue.then(async () => {
        const salt = bytes(16), iv = bytes(12), [aes, mac] = await keys(salt);
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, plain);
        const payload = [b64(salt.buffer), b64(iv.buffer), b64(data)].join('.');
        const sig = await crypto.subtle.sign('HMAC', mac, enc.encode(payload));
        localStorage.setItem(tag, payload + '.' + b64(sig));
        sessionStorage.setItem(tag, String(rev));
    }).catch(() => { console.warn('Yerel kayıt kullanılamıyor'); });
    return queue;
}
