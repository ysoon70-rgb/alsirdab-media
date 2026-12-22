// الحفظ في جهاز المستخدم. لو المتصفح يمنع التخزين ترجع false والأداة تكمل عادي
let p; const db = () => p ??= new Promise((ok, no) => { const r = indexedDB.open('raff', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')) });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('s', mode), q = f(t.objectStore('s')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error) }) };
export const read = async () => { try { return await run('readonly', s => s.get('state')) } catch { return null } };
export const write = async v => { try { await run('readwrite', s => s.put(v, 'state')); return true } catch { return false } };
