import { type BoxEntry, type Income, type Expense, monthOf, monthSummary } from './ledger'

/** Money you own at the end of `month` (inside boxes or free): opening + income − real spending. Allocations/transfers are neutral. */
export function totalAvailable(month: string, entries: BoxEntry[], incomes: Income[], expenses: Expense[], opening = 0) {
  const inc = incomes.filter(i => monthOf(i.date) <= month).reduce((s, i) => s + i.amount, 0)
  const exp = expenses.filter(e => monthOf(e.date) <= month && !e.boxId).reduce((s, e) => s + e.amount, 0)
  const wd = -entries.filter(e => monthOf(e.date) <= month && e.kind === 'withdrawal').reduce((s, e) => s + e.amount, 0)
  return opening + inc - exp - wd
}
export const prevMonth = (m: string) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

export function report(month: string, entries: BoxEntry[], incomes: Income[], expenses: Expense[], opening = 0) {
  const m = monthSummary(month, entries, incomes, expenses, opening)
  const start = totalAvailable(prevMonth(month), entries, incomes, expenses, opening)
  const end = totalAvailable(month, entries, incomes, expenses, opening)
  const inBoxes = entries.filter(e => monthOf(e.date) <= month).reduce((s, e) => s + e.amount, 0)
  const savings = 0
  return { ...m, start, end, inBoxes, free: end - inBoxes, savings }
}
