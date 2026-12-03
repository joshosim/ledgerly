import { describe, it, expect } from 'vitest'
import * as R from './reminders'
import type { Habit } from './habits'

const habit = (o: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Prayer', color: '#8B5CF6', icon: 'x', createdAt: '2026-11-01', archived: false, weekdays: [0, 1, 2, 3, 4, 5, 6], reminder: '07:00', ...o })
const base = (o: Partial<R.Ctx> = {}): R.Ctx => ({ habits: [habit()], logs: [], entries: [], expenses: [], today: '2026-12-02', settings: { spendOn: false, spendTime: '20:00', monthOn: false, lowOn: true, lowPct: 0.1 }, ...o })
const t = (s: string) => new Date(s)

describe('habit reminders', () => {
  it('fires at the set time, only once, and only within the grace window', () => {
    expect(R.dueNow(t('2026-12-02T06:59:00'), base(), new Set())).toHaveLength(0)
    const due = R.dueNow(t('2026-12-02T07:05:00'), base(), new Set()); expect(due).toHaveLength(1); expect(due[0].title).toBe('Time for Prayer')
    expect(R.dueNow(t('2026-12-02T07:05:00'), base(), new Set([due[0].key]))).toHaveLength(0)
    expect(R.dueNow(t('2026-12-02T10:30:00'), base(), new Set())).toHaveLength(0)
  })
  it('skips completed, archived, unscheduled and pre-creation days', () => {
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ logs: [{ habitId: 'h', date: '2026-12-02' }] }), new Set())).toHaveLength(0)
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ habits: [habit({ archived: true })] }), new Set())).toHaveLength(0)
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ habits: [habit({ weekdays: [1] })] }), new Set())).toHaveLength(0) // Wed is not Monday
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ habits: [habit({ createdAt: '2026-12-03' })] }), new Set())).toHaveLength(0)
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ habits: [habit({ reminder: undefined })] }), new Set())).toHaveLength(0)
  })
  it('mentions the streak', () => {
    const logs = ['2026-11-30', '2026-12-01'].map(date => ({ habitId: 'h', date }))
    expect(R.dueNow(t('2026-12-02T07:01:00'), base({ logs }), new Set())[0].body).toMatch(/2-day streak/)
  })
})

describe('money reminders', () => {
  const s = { spendOn: true, spendTime: '20:00', monthOn: true, lowOn: true, lowPct: 0.1 }
  it('daily spending reminder is skipped once something is recorded', () => {
    expect(R.dueNow(t('2026-12-02T20:01:00'), base({ habits: [], settings: s }), new Set())[0].title).toMatch(/spending/)
    const ex = [{ id: 'e', amount: 100, category: 'Food', date: '2026-12-02', description: '', createdAt: 0 }]
    expect(R.dueNow(t('2026-12-02T20:01:00'), base({ habits: [], settings: s, expenses: ex }), new Set())).toHaveLength(0)
  })
  it('new-month reminder only on the 1st and only before you allocate', () => {
    expect(R.dueNow(t('2026-12-01T09:01:00'), base({ habits: [], settings: s, today: '2026-12-01' }), new Set())[0].title).toBe('New month, new plan')
    expect(R.dueNow(t('2026-12-02T09:01:00'), base({ habits: [], settings: { ...s, spendOn: false } }), new Set())).toHaveLength(0)
    const al = [{ id: 'a', boxId: 'b', kind: 'allocation' as const, amount: 100, reason: '', date: '2026-12-01', createdAt: 0 }]
    expect(R.dueNow(t('2026-12-01T09:01:00'), base({ habits: [], settings: { ...s, spendOn: false }, today: '2026-12-01', entries: al }), new Set())).toHaveLength(0)
  })
  it('low balance alerts when crossing the threshold or emptying, never when refilling', () => {
    expect(R.lowBalanceAlert('Food', 50000, 4000, 50000, 0.1)?.title).toMatch(/running low/)
    expect(R.lowBalanceAlert('Food', 4000, 3000, 50000, 0.1)).toBeNull()      // already low: no repeat
    expect(R.lowBalanceAlert('Food', 4000, 0, 50000, 0.1)?.title).toMatch(/empty/)
    expect(R.lowBalanceAlert('Food', 1000, 5000, 50000, 0.1)).toBeNull()
    expect(R.lowBalanceAlert('Food', 50000, 40000, 50000, 0.1)).toBeNull()
  })
})

describe('scheduling helpers', () => {
  it('upcoming covers future days only and ids are stable positive ints', () => {
    const list = R.upcoming(t('2026-12-02T08:00:00'), base(), 3)
    expect(list.map(r => r.key)).toEqual(['habit:h:2026-12-03', 'habit:h:2026-12-04'])  // today's 07:00 already passed
    expect(R.idFor('habit:h:2026-12-03')).toBe(R.idFor('habit:h:2026-12-03'))
    expect(R.idFor('x')).toBeGreaterThan(0)
  })
})
