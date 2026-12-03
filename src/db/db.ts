import initSqlJs, { type Database } from 'sql.js'
import type { Box, BoxEntry, Expense, Income } from '../domain/ledger'
import type { Habit, HabitLog } from '../domain/habits'
import * as FS from './fileStore'

const IDB_NAME = 'ledgerly', IDB_STORE = 'sqlite', IDB_KEY = 'main'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS boxes (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT, icon TEXT, created_at INTEGER, archived INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS box_entries (id TEXT PRIMARY KEY, box_id TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL, reason TEXT, date TEXT NOT NULL, created_at INTEGER, pair_id TEXT);
CREATE TABLE IF NOT EXISTS incomes (id TEXT PRIMARY KEY, amount INTEGER NOT NULL, source TEXT, date TEXT NOT NULL, description TEXT, created_at INTEGER);
CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, amount INTEGER NOT NULL, category TEXT, date TEXT NOT NULL, description TEXT, created_at INTEGER, box_id TEXT);
CREATE TABLE IF NOT EXISTS habits (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT, icon TEXT, created_at TEXT, archived INTEGER DEFAULT 0, reminder TEXT, weekdays TEXT);
CREATE TABLE IF NOT EXISTS habit_logs (habit_id TEXT NOT NULL, date TEXT NOT NULL, PRIMARY KEY (habit_id, date));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
-- Financial history is append-only: the database itself refuses edits and deletes.
CREATE TRIGGER IF NOT EXISTS no_update_entries BEFORE UPDATE ON box_entries BEGIN SELECT RAISE(ABORT,'box_entries is append-only'); END;
CREATE TRIGGER IF NOT EXISTS no_delete_entries BEFORE DELETE ON box_entries BEGIN SELECT RAISE(ABORT,'box_entries is append-only'); END;
CREATE TRIGGER IF NOT EXISTS no_delete_incomes BEFORE DELETE ON incomes BEGIN SELECT RAISE(ABORT,'incomes cannot be deleted'); END;
CREATE TRIGGER IF NOT EXISTS no_delete_expenses BEFORE DELETE ON expenses BEGIN SELECT RAISE(ABORT,'expenses cannot be deleted'); END;
`

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_NAME, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE)
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
async function idbGet(): Promise<Uint8Array | null> {
  const d = await idb()
  return new Promise((res, rej) => { const q = d.transaction(IDB_STORE).objectStore(IDB_STORE).get(IDB_KEY); q.onsuccess = () => res((q.result as Uint8Array) ?? null); q.onerror = () => rej(q.error) })
}
async function idbPut(bytes: Uint8Array): Promise<void> {
  const d = await idb()
  return new Promise((res, rej) => { const t = d.transaction(IDB_STORE, 'readwrite'); t.objectStore(IDB_STORE).put(bytes, IDB_KEY); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}

let db: Database
let saveChain: Promise<void> = Promise.resolve()
let useFile = false
let fileWasMissing = false
let fileError: string | undefined
/** Serialised, awaited persistence: every write is flushed to storage before the UI continues.
 *  Desktop/phone app: a real SQLite file in the app data folder. Browser (or if the file ever fails): IndexedDB. */
export function persist(): Promise<void> {
  saveChain = saveChain.catch(() => {}).then(async () => {
    const bytes = db.export()
    if (useFile) {
      try { await FS.write(bytes); fileError = undefined; return } catch (e) { fileError = String(e); console.warn('file save failed, using browser storage', e) }
    }
    await idbPut(bytes)
  })
  return saveChain
}
async function loadBytes(): Promise<Uint8Array | null> {
  if (FS.available()) {
    try { const f = await FS.read(); useFile = true; fileWasMissing = !f; return f ?? (await idbGet()) /* first run after upgrade: migrate old browser-storage data */ }
    catch (e) { fileError = String(e); useFile = false; console.warn('file storage unavailable', e) }
  }
  return idbGet()
}
export async function storageStatus(): Promise<{ mode: 'file' | 'browser'; path?: string; error?: string }> {
  if (!useFile) return { mode: 'browser', error: fileError }
  try { return { mode: 'file', path: await FS.path(), error: fileError } } catch { return { mode: 'file', error: fileError } }
}

export async function openDb(): Promise<void> {
  const SQL = await initSqlJs({ locateFile: () => `${import.meta.env.BASE_URL}sql-wasm.wasm` })
  const saved = await loadBytes()
  try {
    db = saved ? new SQL.Database(saved) : new SQL.Database()
    db.run(SCHEMA); db.exec('SELECT count(*) FROM box_entries')
  } catch (e) {
    // The main file is damaged: fall back to the previous version kept by the last save.
    const bak = useFile ? await FS.readBackup().catch(() => null) : null
    if (!bak) throw e
    console.warn('database file unreadable, restored from .bak', e)
    db = new SQL.Database(bak); db.run(SCHEMA); fileWasMissing = true
  }
  if (!saved || fileWasMissing) await persist()   // creates the file on first run / migrates old data into it
  try { await navigator.storage?.persist?.() } catch { /* best effort */ }
}

const all = <T,>(sql: string, p: (string | number | null)[] = []): T[] => {
  const st = db.prepare(sql); st.bind(p); const out: T[] = []
  while (st.step()) out.push(st.getAsObject() as T); st.free(); return out
}
const run = (sql: string, p: (string | number | null)[] = []) => db.run(sql, p)

export interface Snapshot { boxes: Box[]; entries: BoxEntry[]; incomes: Income[]; expenses: Expense[]; habits: Habit[]; logs: HabitLog[]; settings: Record<string, string> }

export function loadAll(): Snapshot {
  return {
    boxes: all<any>('SELECT * FROM boxes ORDER BY created_at').map(r => ({ id: r.id, name: r.name, color: r.color, icon: r.icon, createdAt: r.created_at, archived: !!r.archived })),
    entries: all<any>('SELECT * FROM box_entries ORDER BY created_at, rowid').map(r => ({ id: r.id, boxId: r.box_id, kind: r.kind, amount: r.amount, reason: r.reason, date: r.date, createdAt: r.created_at, pairId: r.pair_id ?? undefined })),
    incomes: all<any>('SELECT * FROM incomes ORDER BY date, created_at').map(r => ({ id: r.id, amount: r.amount, source: r.source, date: r.date, description: r.description ?? '', createdAt: r.created_at })),
    expenses: all<any>('SELECT * FROM expenses ORDER BY date, created_at').map(r => ({ id: r.id, amount: r.amount, category: r.category, date: r.date, description: r.description ?? '', createdAt: r.created_at, boxId: r.box_id ?? undefined })),
    habits: all<any>('SELECT * FROM habits ORDER BY created_at').map(r => ({ id: r.id, name: r.name, color: r.color, icon: r.icon, createdAt: r.created_at, archived: !!r.archived, reminder: r.reminder ?? undefined, weekdays: JSON.parse(r.weekdays) })),
    logs: all<any>('SELECT * FROM habit_logs').map(r => ({ habitId: r.habit_id, date: r.date })),
    settings: Object.fromEntries(all<any>('SELECT * FROM settings').map(r => [r.key, r.value])),
  }
}

/** Run several writes atomically, then persist. */
export async function tx(fn: () => void): Promise<void> {
  db.run('BEGIN')
  try { fn(); db.run('COMMIT') } catch (e) { db.run('ROLLBACK'); throw e }
  await persist()
}

export const q = {
  insertBox: (b: Box) => run('INSERT INTO boxes VALUES (?,?,?,?,?,?)', [b.id, b.name, b.color, b.icon, b.createdAt, b.archived ? 1 : 0]),
  updateBox: (b: Box) => run('UPDATE boxes SET name=?,color=?,icon=?,archived=? WHERE id=?', [b.name, b.color, b.icon, b.archived ? 1 : 0, b.id]),
  insertEntry: (e: BoxEntry) => run('INSERT INTO box_entries VALUES (?,?,?,?,?,?,?,?)', [e.id, e.boxId, e.kind, e.amount, e.reason, e.date, e.createdAt, e.pairId ?? null]),
  insertIncome: (i: Income) => run('INSERT INTO incomes VALUES (?,?,?,?,?,?)', [i.id, i.amount, i.source, i.date, i.description, i.createdAt]),
  insertExpense: (e: Expense) => run('INSERT INTO expenses VALUES (?,?,?,?,?,?,?)', [e.id, e.amount, e.category, e.date, e.description, e.createdAt, e.boxId ?? null]),
  upsertHabit: (h: Habit) => run('INSERT OR REPLACE INTO habits VALUES (?,?,?,?,?,?,?,?)', [h.id, h.name, h.color, h.icon, h.createdAt, h.archived ? 1 : 0, h.reminder ?? null, JSON.stringify(h.weekdays)]),
  addLog: (l: HabitLog) => run('INSERT OR IGNORE INTO habit_logs VALUES (?,?)', [l.habitId, l.date]),
  removeLog: (l: HabitLog) => run('DELETE FROM habit_logs WHERE habit_id=? AND date=?', [l.habitId, l.date]),
  setSetting: (k: string, v: string) => run('INSERT OR REPLACE INTO settings VALUES (?,?)', [k, v]),
}

export type ClearScope = 'habits' | 'finance' | 'everything'
const TRIGGERS = ['no_update_entries', 'no_delete_entries', 'no_delete_incomes', 'no_delete_expenses']
async function idbClearAll() {
  const d = await idb()
  return new Promise<void>((res, rej) => { const t = d.transaction(IDB_STORE, 'readwrite'); t.objectStore(IDB_STORE).clear(); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}
/** Deliberate, user-confirmed deletion. The append-only triggers are only lifted here, then restored. */
export async function clearData(scope: ClearScope): Promise<void> {
  await saveChain
  if (scope === 'everything') {
    const SQL = await initSqlJs({ locateFile: () => `${import.meta.env.BASE_URL}sql-wasm.wasm` })
    db.close(); db = new SQL.Database(); db.run(SCHEMA)
    await idbClearAll()        // also removes old safety copies so nothing lingers
    await persist(); if (useFile) await FS.dropBackup().catch(() => {}); return
  }
  await tx(() => {
    if (scope === 'habits') { db.run('DELETE FROM habit_logs'); db.run('DELETE FROM habits'); return }
    TRIGGERS.forEach(t => db.run(`DROP TRIGGER IF EXISTS ${t}`))
    ;['box_entries', 'expenses', 'incomes', 'boxes'].forEach(t => db.run(`DELETE FROM ${t}`))
    db.run("DELETE FROM settings WHERE key = 'opening_balance'")
    db.run(SCHEMA)            // recreates the triggers
  })
  if (useFile) await FS.dropBackup().catch(() => {})   // the .bak would still hold the deleted data
}

export const exportSqlite = () => db.export()
export const exportJson = () => JSON.stringify({ app: 'ledgerly', version: 1, exportedAt: new Date().toISOString(), data: { ...loadAll(), settings: undefined } }, null, 2)

/** Non-destructive import: only inserts records whose ids are not already present. */
export async function importJson(text: string): Promise<{ added: number }> {
  const parsed = JSON.parse(text)
  if (parsed?.app !== 'ledgerly' || !parsed.data) throw new Error('This is not a Ledgerly export file.')
  const d = parsed.data as Snapshot
  const have = (t: string, col = 'id') => new Set(all<any>(`SELECT ${col} AS k FROM ${t}`).map(r => r.k))
  let added = 0
  await tx(() => {
    const hb = have('boxes'), he = have('box_entries'), hi = have('incomes'), hx = have('expenses'), hh = have('habits')
    d.boxes?.forEach(b => { if (!hb.has(b.id)) { q.insertBox(b); added++ } })
    d.entries?.forEach(e => { if (!he.has(e.id)) { q.insertEntry(e); added++ } })
    d.incomes?.forEach(i => { if (!hi.has(i.id)) { q.insertIncome(i); added++ } })
    d.expenses?.forEach(e => { if (!hx.has(e.id)) { q.insertExpense(e); added++ } })
    d.habits?.forEach(h => { if (!hh.has(h.id)) { q.upsertHabit(h); added++ } })
    d.logs?.forEach(l => q.addLog(l))
  })
  return { added }
}

export async function restoreSqlite(bytes: Uint8Array): Promise<void> {
  // Safety copy first: never silently destroy the current data.
  const SQL = await initSqlJs({ locateFile: () => `${import.meta.env.BASE_URL}sql-wasm.wasm` })
  const test = new SQL.Database(bytes)
  try { test.exec('SELECT count(*) FROM box_entries'); } catch { throw new Error('That file is not a valid Ledgerly backup.') } finally { test.close() }
  await idbPutBackup(db.export())
  db.close(); db = new SQL.Database(bytes); db.run(SCHEMA); await persist()
}
async function idbPutBackup(bytes: Uint8Array) {
  const d = await idb()
  return new Promise<void>((res, rej) => { const t = d.transaction(IDB_STORE, 'readwrite'); t.objectStore(IDB_STORE).put(bytes, `pre-restore-${Date.now()}`); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}

export async function hashSecret(secret: string, saltB64?: string) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), c => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, key, 256)
  const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
  return { salt: b64(salt), hash: b64(new Uint8Array(bits)) }
}
