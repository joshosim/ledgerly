// Local notifications. Everything here runs on-device: no push service, no internet.
//  desktop (Tauri): checked every 30s while the app is running (it stays alive in the menu bar / tray)
//  phone   (Tauri): the next 7 days are handed to the OS scheduler, so they fire even if the app is closed
//  browser (dev)  : standard Web Notification, only while the tab is open
import * as R from '../domain/reminders'
import { lowBalanceAlert } from '../domain/reminders'

export type Mode = 'desktop' | 'mobile' | 'web'
export type Perm = 'granted' | 'denied' | 'default' | 'unsupported'
export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
export const mode = (): Mode => (isTauri() ? (/Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop') : 'web')
const plugin = () => import('@tauri-apps/plugin-notification')

export async function permission(): Promise<Perm> {
  try {
    if (isTauri()) return (await (await plugin()).isPermissionGranted()) ? 'granted' : 'default'
    return typeof Notification === 'undefined' ? 'unsupported' : (Notification.permission as Perm)
  } catch { return 'unsupported' }
}
export async function requestPermission(): Promise<Perm> {
  try {
    if (isTauri()) return (await (await plugin()).requestPermission()) as Perm
    return typeof Notification === 'undefined' ? 'unsupported' : ((await Notification.requestPermission()) as Perm)
  } catch { return 'unsupported' }
}
export async function show(title: string, body: string): Promise<void> {
  if (isTauri()) { (await plugin()).sendNotification({ title, body }); return }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body })
}

/** The slice of app state the reminder engine needs. */
export interface Snap { ready: boolean; settings: Record<string, string>; habits: R.Ctx['habits']; logs: R.Ctx['logs']; entries: R.Ctx['entries']; expenses: R.Ctx['expenses']; today: string }
const ctxOf = (s: Snap): R.Ctx => ({ habits: s.habits, logs: s.logs, entries: s.entries, expenses: s.expenses, settings: R.readReminderSettings(s.settings), today: s.today })
const enabled = (s: Snap) => s.ready && s.settings.notif_on === '1'

interface Store { getState(): Snap & { setSetting(k: string, v: string): Promise<void> }; subscribe(fn: () => void): () => void }

async function tick(store: Store) {
  const s = store.getState(); if (!enabled(s) || mode() === 'mobile' || (await permission()) !== 'granted') return
  let fired: Set<string>; try { fired = new Set(JSON.parse(s.settings.nf_fired ?? '[]')) } catch { fired = new Set() }
  const due = R.dueNow(new Date(), { ...ctxOf(s), today: todayStr() }, fired)
  if (!due.length) return
  for (const r of due) { await show(r.title, r.body); fired.add(r.key) }
  await s.setSetting('nf_fired', JSON.stringify([...fired].slice(-200)))
}
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

let syncTimer: ReturnType<typeof setTimeout> | undefined
async function syncMobile(store: Store) {
  const s = store.getState(); const p = await plugin()
  await p.cancelAll()
  if (!enabled(s) || (await permission()) !== 'granted') return
  // iOS keeps at most 64 pending notifications, so we schedule a rolling 7-day window.
  for (const r of R.upcoming(new Date(), { ...ctxOf(s), today: todayStr() }, 7).slice(0, 55))
    await p.sendNotification({ id: R.idFor(r.key), title: r.title, body: r.body, schedule: p.Schedule.at(r.at, false, true) })
}

/** Tell the native side whether closing the window should hide it (keeping reminders alive) instead of quitting. */
export async function applyCloseToTray(enabled: boolean) {
  if (mode() !== 'desktop') return
  try { await (await import('@tauri-apps/api/core')).invoke('set_close_to_tray', { enabled }) } catch (e) { console.warn('close-to-tray not applied', e) }
}

let started = false
/** Call once after the database is loaded. Safe to call twice. */
export function startReminders(store: Store) {
  if (started) return; started = true
  tick(store); setInterval(() => tick(store), 30_000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(store) })
  if (mode() === 'mobile') {
    const run = () => { clearTimeout(syncTimer); syncTimer = setTimeout(() => syncMobile(store).catch(e => console.warn('reminder sync failed', e)), 1200) }
    store.subscribe(run); run()
  }
}

/** Instant alert when a box crosses the low-balance threshold (or empties). */
export async function checkLow(s: Snap, boxName: string, before: number, after: number, inflow: number) {
  const st = R.readReminderSettings(s.settings)
  if (!enabled(s) || !st.lowOn || (await permission()) !== 'granted') return
  const a = lowBalanceAlert(boxName, before, after, inflow, st.lowPct); if (a) await show(a.title, a.body)
}
