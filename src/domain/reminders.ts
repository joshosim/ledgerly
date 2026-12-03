// Pure reminder logic: decides WHAT to remind about and WHEN. No I/O, so it is unit-tested.
import { type BoxEntry, type Expense, formatNaira, monthOf } from './ledger'
import * as H from './habits'

export interface ReminderSettings { spendOn: boolean; spendTime: string; monthOn: boolean; lowOn: boolean; lowPct: number }
export const readReminderSettings = (s: Record<string, string>): ReminderSettings => ({
  spendOn: s.rem_spend_on === '1', spendTime: /^\d\d:\d\d$/.test(s.rem_spend_time ?? '') ? s.rem_spend_time : '20:00',
  monthOn: s.rem_month_on === '1', lowOn: s.rem_low_on !== '0', lowPct: Math.min(50, Math.max(1, Number(s.rem_low_pct) || 10)) / 100,
})

export interface Ctx { habits: H.Habit[]; logs: H.HabitLog[]; entries: BoxEntry[]; expenses: Expense[]; settings: ReminderSettings; today: string }
export interface Reminder { key: string; at: Date; title: string; body: string }

const at = (day: string, hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); const d = H.parseYmd(day); d.setHours(h, m, 0, 0); return d }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Every reminder that applies on a given calendar day (before checking whether its time has come). */
export function remindersForDay(day: string, c: Ctx): Reminder[] {
  const out: Reminder[] = []
  const dow = H.parseYmd(day).getDay()
  for (const h of c.habits) {
    if (h.archived || !h.reminder || day < h.createdAt || !h.weekdays.includes(dow)) continue
    const done = new Set(c.logs.filter(l => l.habitId === h.id).map(l => l.date))
    if (done.has(day)) continue
    const streak = day === c.today ? H.streaks(h, done, c.today).current : 0
    out.push({ key: `habit:${h.id}:${day}`, at: at(day, h.reminder), title: `Time for ${h.name}`, body: streak > 0 ? `Keep your ${streak}-day streak alive.` : 'A small step today counts.' })
  }
  const s = c.settings
  if (s.spendOn) {
    const logged = c.expenses.some(e => e.date === day) || c.entries.some(e => e.date === day && e.kind === 'withdrawal')
    if (!logged) out.push({ key: `spend:${day}`, at: at(day, s.spendTime), title: "Record today's spending", body: 'Add what you spent so your money boxes stay accurate.' })
  }
  if (s.monthOn && day.endsWith('-01')) {
    const m = monthOf(day)
    if (!c.entries.some(e => e.kind === 'allocation' && monthOf(e.date) === m))
      out.push({ key: `month:${m}`, at: at(day, '09:00'), title: 'New month, new plan', body: `Record your income and fill your money boxes for ${MONTHS[Number(m.slice(5)) - 1]}.` })
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** Reminders whose time has arrived (within a grace window, so a late app start still catches them) and that were not yet sent. */
export function dueNow(now: Date, c: Ctx, fired: Set<string>, graceMin = 120): Reminder[] {
  return remindersForDay(H.ymd(now), c).filter(r => r.at <= now && now.getTime() - r.at.getTime() <= graceMin * 60000 && !fired.has(r.key))
}

/** Future reminders for OS-level scheduling (phones deliver these even when the app is closed). */
export function upcoming(now: Date, c: Ctx, days = 7): Reminder[] {
  const out: Reminder[] = []
  for (let i = 0; i < days; i++) out.push(...remindersForDay(H.addDays(H.ymd(now), i), c).filter(r => r.at > now))
  return out
}

export function lowBalanceAlert(name: string, before: number, after: number, inflow: number, pct: number): { title: string; body: string } | null {
  if (inflow <= 0 || after >= before) return null
  if (after <= 0 && before > 0) return { title: `${name} is empty`, body: `You've used all of ${formatNaira(before)}.` }
  if (before / inflow > pct && after / inflow <= pct) return { title: `${name} is running low`, body: `${formatNaira(after)} left (${Math.round((after / inflow) * 100)}% of ${formatNaira(inflow)}).` }
  return null
}

/** Stable positive integer id for a reminder key (phone notification ids must be ints). */
export function idFor(key: string): number { let h = 7; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0; return Math.abs(h) % 2147483000 + 1 }
