import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
function connect() {
    try {
        if (url && key && url.startsWith("https://"))
            return createClient(url, key, { global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.any([...(init?.signal ? [init.signal] : []), AbortSignal.timeout(9000)]) }) } });
    }
    catch { }
}
export const db = connect();
export async function rpc(name: string, args: Record<string, unknown> = {}) {
    if (!db)
        throw Error('Supabase yapılandırılmadı');
    const { data, error } = await db.rpc(name, args);
    if (error)
        throw Error(error.message);
    return data;
}
