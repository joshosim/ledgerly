import { create } from 'zustand'
import * as DB from '../db/db'
import * as L from '../domain/ledger'
import * as H from '../domain/habits'
import { checkLow } from '../lib/notify'

const now = () => new Date()
export const todayStr = () => H.ymd(now())

interface State {
  ready: boolean; error?: string
  boxes: L.Box[]; entries: L.BoxEntry[]; incomes: L.Income[]; expenses: L.Expense[]
  habits: H.Habit[]; logs: H.HabitLog[]; settings: Record<string, string>
  month: string; today: string; unlocked: boolean
  init(): Promise<void>; reload(): void
  setMonth(m: string): void; refreshToday(): void; setUnlocked(v: boolean): void
  addBox(p: { name: string; color: string; icon: string; amount: number; date: string }): Promise<void>
  editBox(id: string, p: { name: string; color: string; icon: string }): Promise<void>
  deposit(boxId: string, amount: number, date: string, reason: string): Promise<void>
  withdraw(boxId: string, amount: number, date: string, reason: string): Promise<void>
  transfer(from: string, to: string, amount: number, date: string): Promise<void>
  adjust(boxId: string, signed: number, date: string, reason: string): Promise<void>
  addIncome(p: Omit<L.Income, 'id' | 'createdAt'>, allocations: { boxId: string; amount: number }[]): Promise<void>
  addExpense(p: Omit<L.Expense, 'id' | 'createdAt'>): Promise<void>
  addHabit(p: { name: string; color: string; icon: string; weekdays: number[]; reminder?: string }): Promise<void>
  archiveHabit(id: string): Promise<void>
  setHabitReminder(id: string, time?: string): Promise<void>
  toggleHabit(id: string): Promise<void>
  setSetting(k: string, v: string): Promise<void>
}

export const useStore = create<State>((set, get) => {
  const apply = () => set(DB.loadAll())
  const write = async (fn: () => void) => { await DB.tx(fn); apply() }
  const lowCheck = (boxId: string, before: number) => {
    const s = get(); const box = s.boxes.find(b => b.id === boxId); if (!box) return
    const st = L.boxStats(s.entries, boxId); checkLow(s, box.name, before, st.balance, st.allocated + st.deposits).catch(() => {})
  }
  return {
    ready: false, boxes: [], entries: [], incomes: [], expenses: [], habits: [], logs: [], settings: {},
    month: todayStr().slice(0, 7), today: todayStr(), unlocked: false,
    async init() {
      try { await DB.openDb(); apply(); set({ ready: true, unlocked: !get().settings.auth_hash }) }
      catch (e) { set({ error: (e as Error).message, ready: true }) }
    },
    reload: apply,
    setMonth: month => set({ month }),
    refreshToday() { const t = todayStr(); if (t !== get().today) set({ today: t }) },
    setUnlocked: unlocked => set({ unlocked }),

    async addBox({ name, color, icon, amount, date }) {
      if (!name.trim()) throw new L.LedgerError('Give the box a name.')
      if (get().boxes.some(b => !b.archived && b.name.toLowerCase() === name.trim().toLowerCase())) throw new L.LedgerError('A box with that name already exists.')
      const box: L.Box = { id: L.uid(), name: name.trim(), color, icon, createdAt: Date.now(), archived: false }
      const es = amount > 0 ? L.allocate(get().entries, box.id, amount, date, 'Initial allocation') : []
      await write(() => { DB.q.insertBox(box); es.forEach(DB.q.insertEntry) })
    },
    async editBox(id, p) {
      const b = get().boxes.find(x => x.id === id)!; if (!p.name.trim()) throw new L.LedgerError('Give the box a name.')
      await write(() => DB.q.updateBox({ ...b, ...p, name: p.name.trim() }))
    },
    async deposit(boxId, amount, date, reason) { const es = L.deposit(get().entries, boxId, amount, date, reason || 'Deposit'); await write(() => es.forEach(DB.q.insertEntry)) },
    async withdraw(boxId, amount, date, reason) { const before = L.boxBalance(get().entries, boxId); const es = L.withdraw(get().entries, boxId, amount, date, reason); await write(() => es.forEach(DB.q.insertEntry)); lowCheck(boxId, before) },
    async transfer(from, to, amount, date) { const es = L.transfer(get().entries, from, to, amount, date); await write(() => es.forEach(DB.q.insertEntry)) },
    async adjust(boxId, signed, date, reason) { const es = L.adjust(get().entries, boxId, signed, date, reason); await write(() => es.forEach(DB.q.insertEntry)) },

    async addIncome(p, allocations) {
      L.makeEntry // (tree-shake guard)
      if (!Number.isInteger(p.amount) || p.amount <= 0) throw new L.LedgerError('Amount must be greater than zero.')
      if (!p.source.trim()) throw new L.LedgerError('Choose an income source.')
      const total = allocations.reduce((s, a) => s + a.amount, 0)
      if (total > p.amount) throw new L.LedgerError('You are allocating more than this income.')
      const inc: L.Income = { ...p, id: L.uid(), createdAt: Date.now() }
      const es = allocations.filter(a => a.amount > 0).flatMap(a => L.allocate(get().entries, a.boxId, a.amount, p.date, `From ${p.source}`))
      await write(() => { DB.q.insertIncome(inc); es.forEach(DB.q.insertEntry) })
    },
    async addExpense(p) {
      if (!Number.isInteger(p.amount) || p.amount <= 0) throw new L.LedgerError('Amount must be greater than zero.')
      if (!p.category) throw new L.LedgerError('Pick a category.')
      const exp: L.Expense = { ...p, id: L.uid(), createdAt: Date.now() }
      const before = p.boxId ? L.boxBalance(get().entries, p.boxId) : 0
      const es = p.boxId ? L.withdraw(get().entries, p.boxId, p.amount, p.date, p.description || p.category) : []
      await write(() => { DB.q.insertExpense(exp); es.forEach(DB.q.insertEntry) })
      if (p.boxId) lowCheck(p.boxId, before)
    },

    async addHabit({ name, color, icon, weekdays, reminder }) {
      if (!name.trim()) throw new H.HabitError('Give the habit a name.')
      if (!weekdays.length) throw new H.HabitError('Pick at least one day.')
      const h: H.Habit = { id: L.uid(), name: name.trim(), color, icon, createdAt: todayStr(), archived: false, weekdays, reminder }
      await write(() => DB.q.upsertHabit(h))
    },
    async archiveHabit(id) { const h = get().habits.find(x => x.id === id)!; await write(() => DB.q.upsertHabit({ ...h, archived: true })) },
    async setHabitReminder(id, time) {
      if (time && !/^\d\d:\d\d$/.test(time)) throw new H.HabitError('Choose a valid time.')
      const h = get().habits.find(x => x.id === id)!; await write(() => DB.q.upsertHabit({ ...h, reminder: time || undefined }))
    },
    async toggleHabit(id) {
      const today = todayStr(); set({ today })
      const next = H.toggleToday(get().logs, id, today, today)
      const on = next.length > get().logs.length
      await write(() => (on ? DB.q.addLog({ habitId: id, date: today }) : DB.q.removeLog({ habitId: id, date: today })))
    },
    async setSetting(k, v) { await write(() => DB.q.setSetting(k, v)) },
  }
})
