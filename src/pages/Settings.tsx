import { useEffect, useRef, useState } from 'react'
import { Download, Upload, ShieldCheck, Database, FileJson, Lock, Trash2, Bell, HardDrive } from 'lucide-react'
import { useStore } from '../store/store'
import * as DB from '../db/db'
import { Card, PageHead, Field, Err, Confirm, Modal, Toggle } from '../components/ui'
import { mode, permission, requestPermission, show, applyCloseToTray, type Perm } from '../lib/notify'
import { downloadBlob } from '../lib/ui'
import { toKobo, fromKobo } from '../domain/ledger'

export function Settings() {
  const s = useStore(); const jsonRef = useRef<HTMLInputElement>(null); const dbRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string }>(); const [pending, setPending] = useState<Uint8Array | null>(null); const [clearing, setClearing] = useState<DB.ClearScope | null>(null)
  const [type, setType] = useState<'password' | 'pin'>((s.settings.auth_type as any) ?? 'pin'); const [secret, setSecret] = useState(''); const [err, setErr] = useState<string>()
  const [opening, setOpening] = useState(String(fromKobo(Number(s.settings.opening_balance ?? 0))))
  const stamp = new Date().toISOString().slice(0, 10)
  const [perm, setPerm] = useState<Perm>('default'); const [autostart, setAutostart] = useState(false); const [store, setStore] = useState<{ mode: string; path?: string; error?: string }>()
  const m = mode(); const on = (k: string, d = false) => (s.settings[k] === undefined ? d : s.settings[k] === '1')
  useEffect(() => { permission().then(setPerm); DB.storageStatus().then(setStore); if (m === 'desktop') import('@tauri-apps/plugin-autostart').then(a => a.isEnabled()).then(setAutostart).catch(() => {}) }, [])
  const flag = (k: string) => (v: boolean) => s.setSetting(k, v ? '1' : '0')
  const toggleMaster = async (v: boolean) => {
    if (!v) return flag('notif_on')(false)
    const p = await requestPermission(); setPerm(p)
    if (p !== 'granted') return setMsg({ ok: false, t: p === 'denied' ? 'Notifications are blocked for Ledgerly. Allow them in your system settings (macOS: System Settings → Notifications → Ledgerly), then try again.' : 'Notifications are not available here.' })
    await flag('notif_on')(true); setMsg({ ok: true, t: 'Reminders are on.' })
  }
  const setAuth = async () => {
    setErr(undefined)
    if (type === 'pin' && !/^\d{4,8}$/.test(secret)) return setErr('A PIN must be 4–8 digits.')
    if (type === 'password' && secret.length < 8) return setErr('A password needs at least 8 characters.')
    const { salt, hash } = await DB.hashSecret(secret)
    await DB.tx(() => { DB.q.setSetting('auth_salt', salt); DB.q.setSetting('auth_hash', hash); DB.q.setSetting('auth_type', type) }); s.reload(); setSecret(''); setMsg({ ok: true, t: 'Lock saved. It will be required next time you open the app.' })
  }
  const Row = ({ icon, title, body, children }: any) => <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 border-b border-white/5 last:border-0"><div className="w-10 h-10 rounded-xl grid place-items-center bg-white/5 text-violet-300 shrink-0">{icon}</div><div className="flex-1 min-w-[180px]"><div className="font-medium">{title}</div><div className="text-xs text-white/45 mt-0.5">{body}</div></div>{children}</div>
  return <div><PageHead title="Settings" sub="Everything lives on this device. Nothing is ever sent anywhere." />
    {msg && <div role="status" className={`mb-4 text-sm px-4 py-3 rounded-xl ${msg.ok ? 'bg-emerald-400/10 text-emerald-300' : 'bg-red-400/10 text-red-300'}`}>{msg.t}</div>}
    <Card className="p-5 mb-5"><div className="label mb-1 flex items-center gap-2"><Bell size={14} />Reminders</div>
      <Row icon={<Bell size={18} />} title="Notifications" body={perm === 'denied' ? 'Blocked by your system — allow Ledgerly in notification settings.' : on('notif_on') ? 'On — habit and money reminders will appear.' : 'Off — turn on to get reminders.'}><Toggle on={on('notif_on')} onChange={toggleMaster} label="Notifications" /></Row>
      {on('notif_on') && <>
        <Row icon={<Bell size={18} />} title="Send a test" body="Check that notifications reach you."><button className="btn btn-ghost" onClick={async () => { await show('Ledgerly', 'Notifications are working.'); setMsg({ ok: true, t: 'Test sent.' }) }}>Test</button></Row>
        <Row icon={<Bell size={18} />} title="Daily spending reminder" body="Nudges you to record today's spending — skipped if you already did."><div className="flex items-center gap-3"><input type="time" aria-label="Spending reminder time" className="input !w-36 !py-2" value={s.settings.rem_spend_time ?? '20:00'} onChange={e => e.target.value && s.setSetting('rem_spend_time', e.target.value)} /><Toggle on={on('rem_spend_on')} onChange={flag('rem_spend_on')} label="Daily spending reminder" /></div></Row>
        <Row icon={<Bell size={18} />} title="New month reminder" body="On the 1st, remind you to record income and fill your boxes."><Toggle on={on('rem_month_on')} onChange={flag('rem_month_on')} label="New month reminder" /></Row>
        <Row icon={<Bell size={18} />} title="Low balance alerts" body="Tell me right away when a box is running low or empty."><div className="flex items-center gap-3"><select aria-label="Low balance threshold" className="input !w-24 !py-2" value={s.settings.rem_low_pct ?? '10'} onChange={e => s.setSetting('rem_low_pct', e.target.value)}>{['5', '10', '20', '25'].map(v => <option key={v} value={v}>{v}%</option>)}</select><Toggle on={on('rem_low_on', true)} onChange={flag('rem_low_on')} label="Low balance alerts" /></div></Row>
        {m === 'desktop' && <>
          <Row icon={<Bell size={18} />} title="Keep running when I close the window" body="Stays in the menu bar / system tray so reminders still arrive. Quit from the tray icon."><Toggle on={on('close_to_tray', true)} onChange={async v => { await flag('close_to_tray')(v); applyCloseToTray(v) }} label="Keep running in background" /></Row>
          <Row icon={<Bell size={18} />} title="Start Ledgerly when I log in" body="So reminders work after a restart."><Toggle on={autostart} onChange={async v => { try { const a = await import('@tauri-apps/plugin-autostart'); await (v ? a.enable() : a.disable()); setAutostart(v) } catch { setMsg({ ok: false, t: 'Could not change the start-at-login setting.' }) } }} label="Start at login" /></Row></>}
      </>}
      <p className="text-xs text-white/40 mt-3">{m === 'web' ? 'Browser preview: reminders only appear while this tab is open. The desktop and phone apps deliver them properly.' : m === 'desktop' ? 'Reminders are sent while Ledgerly is running (it can live in the menu bar). Habit reminder times are set on each habit.' : 'Reminders are scheduled with your phone for the next 7 days, so they arrive even when the app is closed. Open the app at least once a week to refresh them.'} Everything stays on this device.</p></Card>
    <Card className="p-5 mb-5"><div className="label mb-1 flex items-center gap-2"><HardDrive size={14} />Where your data lives</div>
      <Row icon={<HardDrive size={18} />} title={store?.mode === 'file' ? 'Database file on this device' : 'Browser storage'} body={store?.mode === 'file' ? (store.path ?? 'App data folder') + ' — plus a .bak copy of the previous save.' : 'Stored inside this browser. Clearing site data would erase it, so back up regularly.'}><span className="text-xs text-white/40">{store?.error ? 'Last save had a problem — back up now.' : 'Offline · no cloud'}</span></Row></Card>
    <Card className="p-5 mb-5"><div className="label mb-1">Backup & restore</div>
      <Row icon={<Database size={18} />} title="Backup database" body="Download the full SQLite file."><button className="btn btn-ghost" onClick={() => downloadBlob(`ledgerly-${stamp}.sqlite`, new Uint8Array(DB.exportSqlite()) as unknown as BlobPart, 'application/x-sqlite3')}><Download size={15} />Backup</button></Row>
      <Row icon={<Upload size={18} />} title="Restore from backup" body="Replaces current data — a safety copy is kept first."><><button className="btn btn-ghost" onClick={() => dbRef.current?.click()}>Restore</button><input ref={dbRef} hidden type="file" accept=".sqlite,.db" onChange={async e => { const f = e.target.files?.[0]; if (f) setPending(new Uint8Array(await f.arrayBuffer())); e.target.value = '' }} /></></Row>
      <Row icon={<FileJson size={18} />} title="Export data (JSON)" body="Readable copy of every record."><button className="btn btn-ghost" onClick={() => downloadBlob(`ledgerly-${stamp}.json`, DB.exportJson(), 'application/json')}><Download size={15} />Export</button></Row>
      <Row icon={<Upload size={18} />} title="Import data (JSON)" body="Adds only records you don't already have. Nothing is overwritten."><><button className="btn btn-ghost" onClick={() => jsonRef.current?.click()}>Import</button><input ref={jsonRef} hidden type="file" accept=".json" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const r = await DB.importJson(await f.text()); s.reload(); setMsg({ ok: true, t: `Imported ${r.added} new records.` }) } catch (x) { setMsg({ ok: false, t: (x as Error).message }) } }} /></></Row></Card>
    <Card className="p-5 mb-5"><div className="label mb-3">Starting balance</div><Field label="Money you had before your first record (₦)" hint="Used as the opening balance in reports."><div className="flex gap-2"><input className="input" inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} /><button className="btn btn-ghost" onClick={async () => { const n = Number(opening.replace(/,/g, '')); if (!Number.isFinite(n) || n < 0) return setMsg({ ok: false, t: 'Enter a valid amount.' }); await s.setSetting('opening_balance', String(toKobo(n))); setMsg({ ok: true, t: 'Starting balance saved.' }) }}>Save</button></div></Field></Card>
    <Card className="p-5"><div className="label mb-3 flex items-center gap-2"><ShieldCheck size={14} />App lock {s.settings.auth_hash && <span className="text-emerald-300 normal-case tracking-normal">· enabled ({s.settings.auth_type})</span>}</div>
      <Err msg={err} /><div className="flex gap-2 mb-4">{(['pin', 'password'] as const).map(t => <button key={t} onClick={() => setType(t)} className={`btn ${type === t ? 'btn-primary' : 'btn-ghost'}`}>{t === 'pin' ? 'PIN' : 'Password'}</button>)}</div>
      <Field label={s.settings.auth_hash ? `New ${type}` : `Choose a ${type}`} hint="Stored only as a salted PBKDF2 hash. If you forget it, restore from a backup file."><div className="flex gap-2"><input className="input" type="password" inputMode={type === 'pin' ? 'numeric' : 'text'} value={secret} onChange={e => setSecret(e.target.value)} autoComplete="new-password" /><button className="btn btn-primary" onClick={setAuth}><Lock size={15} />Save</button></div></Field>
      <p className="text-xs text-white/40">Touch ID unlock arrives with the Tauri desktop build.</p></Card>
    <Card className="p-5 mt-5" style={{ borderColor: 'rgba(248,113,113,.25)' }}><div className="label mb-1 !text-red-300">Danger zone</div>
      <Row icon={<Trash2 size={18} />} title="Clear habits" body="Deletes every habit and its history. Money data is untouched."><button className="btn btn-danger" onClick={() => setClearing('habits')}>Clear habits</button></Row>
      <Row icon={<Trash2 size={18} />} title="Clear money data" body="Deletes all boxes, transactions, income and expenses. Habits and your lock are kept."><button className="btn btn-danger" onClick={() => setClearing('finance')}>Clear money data</button></Row>
      <Row icon={<Trash2 size={18} />} title="Erase everything" body="Resets the app to a fresh install, including your lock and old safety copies."><button className="btn btn-danger" onClick={() => setClearing('everything')}>Erase everything</button></Row></Card>
    {clearing && <ClearModal scope={clearing} onClose={() => setClearing(null)} onDone={t => setMsg({ ok: true, t })} />}
    <Confirm open={!!pending} onClose={() => setPending(null)} title="Restore this backup?" body="Your current data will be replaced by the backup. A safety copy of the current data is saved on this device first." confirmLabel="Restore" danger onConfirm={async () => { try { await DB.restoreSqlite(pending!); s.reload(); setMsg({ ok: true, t: 'Backup restored.' }) } catch (x) { setMsg({ ok: false, t: (x as Error).message }) } }} />
  </div>
}

const COPY: Record<DB.ClearScope, { title: string; what: string; done: string }> = {
  habits: { title: 'Clear all habits', what: 'every habit and all of its daily history', done: 'All habits cleared.' },
  finance: { title: 'Clear money data', what: 'all money boxes, transactions, income, expenses and your starting balance', done: 'Money data cleared.' },
  everything: { title: 'Erase everything', what: 'ALL data in the app — money, habits, settings and your app lock', done: 'Everything erased. The app is back to a fresh start.' },
}
function ClearModal({ scope, onClose, onDone }: { scope: DB.ClearScope; onClose: () => void; onDone: (t: string) => void }) {
  const s = useStore(); const [word, setWord] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false); const [err, setErr] = useState<string>()
  const c = COPY[scope]
  return <Modal open onClose={onClose} title={c.title}>
    <p className="text-sm text-white/70 mb-4">This permanently deletes <b className="text-white">{c.what}</b> from this device. It cannot be undone.</p>
    <button className="btn btn-ghost w-full justify-center mb-4" onClick={() => { downloadBlob(`ledgerly-before-clear-${new Date().toISOString().slice(0, 10)}.sqlite`, new Uint8Array(DB.exportSqlite()) as unknown as BlobPart, 'application/x-sqlite3'); setSaved(true) }}><Download size={15} />{saved ? 'Backup downloaded — download again' : 'Download a backup first (recommended)'}</button>
    <Err msg={err} />
    <Field label="Type DELETE to confirm"><input className="input" value={word} onChange={e => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" /></Field>
    <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      <button className="btn btn-danger" disabled={word !== 'DELETE' || busy} onClick={async () => { setBusy(true); try { await DB.clearData(scope); s.reload(); if (scope === 'everything') s.setUnlocked(true); onDone(c.done); onClose() } catch (e) { setErr((e as Error).message); setBusy(false) } }}>{busy ? 'Deleting…' : 'Delete permanently'}</button></div>
  </Modal>
}
