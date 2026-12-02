import { describe, it, expect } from 'vitest'
import * as L from './ledger'
import * as H from './habits'

const D = '2026-11-10'
const add = (es: L.BoxEntry[], more: L.BoxEntry[]) => [...es, ...more]

describe('ledger', () => {
  it('offering example: 5,000 -> withdraw 1,000 -> 4,000', () => {
    let es: L.BoxEntry[] = []
    es = add(es, L.allocate(es, 'off', L.toKobo(5000), D, 'Initial allocation'))
    es = add(es, L.withdraw(es, 'off', L.toKobo(1000), D, 'Church offering'))
    const s = L.boxStats(es, 'off')
    expect(s.balance).toBe(L.toKobo(4000)); expect(s.initial).toBe(L.toKobo(5000)); expect(s.withdrawals).toBe(L.toKobo(1000))
    expect(es).toHaveLength(2)
  })
  it('rejects overdraft, zero, negative, fractional kobo, missing reason', () => {
    const es = L.allocate([], 'a', 1000, D)
    expect(() => L.withdraw(es, 'a', 1001, D, 'x')).toThrow(/Insufficient/)
    expect(() => L.withdraw(es, 'a', 0, D, 'x')).toThrow()
    expect(() => L.withdraw(es, 'a', -5, D, 'x')).toThrow()
    expect(() => L.withdraw(es, 'a', 1.5, D, 'x')).toThrow()
    expect(() => L.withdraw(es, 'a', 10, D, ' ')).toThrow(/reason/)
    expect(() => L.withdraw(es, 'a', 10, 'bad', 'x')).toThrow(/date/)
  })
  it('transfers and allocations are not spending; withdrawals are', () => {
    let es: L.BoxEntry[] = []
    es = add(es, L.allocate(es, 'a', 100000, D)); es = add(es, L.allocate(es, 'b', 50000, D))
    es = add(es, L.transfer(es, 'a', 'b', 30000, D))
    let m = L.monthSummary('2026-11', es, [{ id: 'i', amount: 200000, source: 'Salary', date: D, description: '', createdAt: 0 }], [])
    expect(m.totalSpent).toBe(0); expect(L.boxBalance(es, 'a')).toBe(70000); expect(L.boxBalance(es, 'b')).toBe(80000)
    es = add(es, L.withdraw(es, 'a', 20000, D, 'bus'))
    m = L.monthSummary('2026-11', es, [{ id: 'i', amount: 200000, source: 'Salary', date: D, description: '', createdAt: 0 }], [])
    expect(m.totalSpent).toBe(20000); expect(m.allocated).toBe(150000)
    expect(m.remaining).toBe(200000 - 20000) // nothing is lost: income minus spending
  })
  it('transfer cannot overdraw or self-transfer; adjustments cannot go negative', () => {
    const es = L.allocate([], 'a', 1000, D)
    expect(() => L.transfer(es, 'a', 'b', 2000, D)).toThrow(/Insufficient/)
    expect(() => L.transfer(es, 'a', 'a', 10, D)).toThrow()
    expect(() => L.adjust(es, 'a', -2000, D, 'fix')).toThrow(/negative/)
    expect(L.adjust(es, 'a', -500, D, 'fix')[0].kind).toBe('adjustment')
  })
  it('linked box expenses are not double counted', () => {
    let es = L.allocate([], 'a', 10000, D); es = add(es, L.withdraw(es, 'a', 3000, D, 'food'))
    const m = L.monthSummary('2026-11', es, [], [{ id: 'e', amount: 3000, category: 'Food', date: D, description: '', createdAt: 0, boxId: 'a' }])
    expect(m.totalSpent).toBe(3000)
  })
})

describe('habits', () => {
  const all = [0, 1, 2, 3, 4, 5, 6]
  const h: H.Habit = { id: 'h', name: 'Prayer', color: '#8B5CF6', icon: 'x', createdAt: '2026-11-01', archived: false, weekdays: all }
  it('only today is tickable; past is locked', () => {
    expect(() => H.toggleToday([], 'h', '2026-11-29', '2026-11-30')).toThrow(/locked/)
    expect(() => H.toggleToday([], 'h', '2026-12-01', '2026-11-30')).toThrow(/future/)
    const l = H.toggleToday([], 'h', '2026-11-30', '2026-11-30'); expect(l).toHaveLength(1)
    expect(H.toggleToday(l, 'h', '2026-11-30', '2026-11-30')).toHaveLength(0)
  })
  it('day states and streaks', () => {
    const done = new Set(['2026-11-27', '2026-11-28', '2026-11-29'])
    expect(H.dayState(h, done, '2026-11-26', '2026-11-30')).toBe('missed')
    expect(H.dayState(h, done, '2026-11-30', '2026-11-30')).toBe('today')
    expect(H.dayState(h, done, '2026-12-02', '2026-11-30')).toBe('future')
    expect(H.dayState(h, done, '2026-10-30', '2026-11-30')).toBe('before')
    expect(H.streaks(h, done, '2026-11-30')).toEqual({ current: 3, best: 3 })
    done.add('2026-11-30'); expect(H.streaks(h, done, '2026-11-30').current).toBe(4)
  })
  it('heatmap has 7 rows per week and ends at the week of today', () => {
    const g = H.heatmap(h, new Set(), '2026-11-30', 10)
    expect(g).toHaveLength(10); expect(g[0]).toHaveLength(7)
    expect(g.flat().some(c => c.date === '2026-11-30')).toBe(true)
  })
})

import { report, totalAvailable } from './reports'
describe('reports', () => {
  it('start + income - spending = end; allocation moves money without losing it', () => {
    let es: L.BoxEntry[] = []
    const inc = [{ id: 'i', amount: 100000, source: 'Salary', date: '2026-10-05', description: '', createdAt: 0 }, { id: 'j', amount: 50000, source: 'Gift', date: '2026-11-02', description: '', createdAt: 0 }]
    es = add(es, L.allocate(es, 'a', 60000, '2026-10-06')); es = add(es, L.withdraw(es, 'a', 10000, '2026-11-03', 'x'))
    const r = report('2026-11', es, inc, [])
    expect(r.start).toBe(100000); expect(r.end).toBe(140000); expect(r.start + r.income - r.totalSpent).toBe(r.end)
    expect(r.inBoxes).toBe(50000); expect(r.free).toBe(90000); expect(totalAvailable('2026-10', es, inc, [])).toBe(100000)
  })
})

describe('formatting', () => {
  it('never shows negative zero', () => { expect(L.formatNaira(-0)).toBe('₦0'); expect(L.boxStats([], 'x').withdrawals).toBe(0); expect(Object.is(L.boxStats([], 'x').withdrawals, -0)).toBe(false) })
})
