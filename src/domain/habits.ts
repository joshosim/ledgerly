// Habit engine. Completion is stored as plain local dates. A day can only be ticked while it is "today";
// once the day passes it is locked: completed stays completed, missed stays missed.

export interface Habit { id: string; name: string; color: string; icon: string; createdAt: string /* YYYY-MM-DD */; archived: boolean; reminder?: string; weekdays: number[] /* 0=Sun..6=Sat scheduled days */ }
export interface HabitLog { habitId: string; date: string }

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d) }

export type DayState = 'done' | 'missed' | 'today' | 'future' | 'off' | 'before'
export class HabitError extends Error {}

export function dayState(h: Habit, done: Set<string>, date: string, today: string): DayState {
  if (date < h.createdAt) return 'before'
  if (!h.weekdays.includes(parseYmd(date).getDay())) return done.has(date) ? 'done' : 'off'
  if (done.has(date)) return 'done'
  if (date > today) return 'future'
  if (date === today) return 'today'
  return 'missed'
}

/** Only today can be toggled. Past days are locked; future days are not allowed. */
export function canToggle(date: string, today: string) { return date === today }
export function toggleToday(logs: HabitLog[], habitId: string, date: string, today: string): HabitLog[] {
  if (!canToggle(date, today)) throw new HabitError(date < today ? 'Past days are locked.' : 'You cannot complete a future day.')
  const exists = logs.some(l => l.habitId === habitId && l.date === date)
  return exists ? logs.filter(l => !(l.habitId === habitId && l.date === date)) : [...logs, { habitId, date }]
}

export function streaks(h: Habit, done: Set<string>, today: string) {
  let current = 0, best = 0, run = 0
  let cursor = h.createdAt
  while (cursor <= today) {
    const scheduled = h.weekdays.includes(parseYmd(cursor).getDay())
    if (done.has(cursor)) { run++; best = Math.max(best, run) }
    else if (scheduled && cursor < today) run = 0
    cursor = addDays(cursor, 1)
  }
  // current streak: walk back from today; today not yet done doesn't break it
  let d = today
  if (!done.has(d)) d = addDays(d, -1)
  while (d >= h.createdAt) {
    const scheduled = h.weekdays.includes(parseYmd(d).getDay())
    if (done.has(d)) current++
    else if (scheduled) break
    d = addDays(d, -1)
  }
  return { current, best }
}

export function completionRate(h: Habit, done: Set<string>, from: string, to: string) {
  let sched = 0, ok = 0
  for (let d = from < h.createdAt ? h.createdAt : from; d <= to; d = addDays(d, 1)) {
    if (h.weekdays.includes(parseYmd(d).getDay())) { sched++; if (done.has(d)) ok++ }
  }
  return sched === 0 ? 0 : ok / sched
}

/** GitHub-style grid: array of week columns (Sun..Sat) ending at the week containing `today`. */
export function heatmap(h: Habit, done: Set<string>, today: string, weeks = 20) {
  const end = addDays(today, 6 - parseYmd(today).getDay())
  const start = addDays(end, -(weeks * 7 - 1))
  const cols: { date: string; state: DayState }[][] = []
  for (let w = 0; w < weeks; w++) {
    const col = []
    for (let i = 0; i < 7; i++) { const date = addDays(start, w * 7 + i); col.push({ date, state: dayState(h, done, date, today) }) }
    cols.push(col)
  }
  return cols
}
