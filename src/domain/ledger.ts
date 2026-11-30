// Pure financial engine. Amounts are integer kobo (1 naira = 100 kobo) to avoid float errors.
// Ledger is append-only: nothing is ever deleted; corrections are adjustment entries.

export type EntryKind =
  | 'allocation'      // income/unallocated -> box   (NOT spending)
  | 'deposit'         // top-up of a box              (NOT spending)
  | 'withdrawal'      // money leaves box, spent      (spending)
  | 'transfer_in'     // from another box             (NOT spending)
  | 'transfer_out'    // to another box               (NOT spending)
  | 'adjustment'      // signed correction            (NOT spending)

export interface BoxEntry {
  id: string; boxId: string; kind: EntryKind
  amount: number            // signed kobo: positive adds to box, negative removes
  reason: string; date: string  // YYYY-MM-DD
  createdAt: number; pairId?: string
}
export interface Box { id: string; name: string; color: string; icon: string; createdAt: number; archived: boolean }
export interface Income { id: string; amount: number; source: string; date: string; description: string; createdAt: number }
export interface Expense { id: string; amount: number; category: string; date: string; description: string; createdAt: number; boxId?: string }

export class LedgerError extends Error {}

const SPEND_KINDS: EntryKind[] = ['withdrawal']
export const toKobo = (n: number) => Math.round(n * 100)
export const fromKobo = (k: number) => k / 100
export const formatNaira = (k: number) => (k = k + 0, // normalises -0
  '₦' + (k / 100).toLocaleString('en-NG', { minimumFractionDigits: k % 100 ? 2 : 0, maximumFractionDigits: 2 }))

export const boxBalance = (entries: BoxEntry[], boxId: string) =>
  entries.filter(e => e.boxId === boxId).reduce((s, e) => s + e.amount, 0)

export const monthOf = (date: string) => date.slice(0, 7)

function assertPositiveInt(n: number, label = 'Amount') {
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) throw new LedgerError(`${label} must be greater than zero.`)
}
function assertDate(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) throw new LedgerError('Please choose a valid date.')
}
let seq = 0
export const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function makeEntry(p: Omit<BoxEntry, 'id' | 'createdAt'>): BoxEntry {
  return { ...p, id: uid(), createdAt: Date.now() }
}

export function allocate(entries: BoxEntry[], boxId: string, amount: number, date: string, reason = 'Allocation'): BoxEntry[] {
  assertPositiveInt(amount); assertDate(date)
  return [makeEntry({ boxId, kind: 'allocation', amount, reason, date })]
}
export function deposit(entries: BoxEntry[], boxId: string, amount: number, date: string, reason = 'Deposit'): BoxEntry[] {
  assertPositiveInt(amount); assertDate(date)
  return [makeEntry({ boxId, kind: 'deposit', amount, reason, date })]
}
export function withdraw(entries: BoxEntry[], boxId: string, amount: number, date: string, reason: string): BoxEntry[] {
  assertPositiveInt(amount); assertDate(date)
  if (!reason.trim()) throw new LedgerError('Please give a reason for the withdrawal.')
  const bal = boxBalance(entries, boxId)
  if (amount > bal) throw new LedgerError(`Insufficient balance. Available: ${formatNaira(bal)}.`)
  return [makeEntry({ boxId, kind: 'withdrawal', amount: -amount, reason: reason.trim(), date })]
}
export function transfer(entries: BoxEntry[], fromId: string, toId: string, amount: number, date: string, reason = 'Transfer'): BoxEntry[] {
  assertPositiveInt(amount); assertDate(date)
  if (fromId === toId) throw new LedgerError('Choose two different boxes.')
  const bal = boxBalance(entries, fromId)
  if (amount > bal) throw new LedgerError(`Insufficient balance. Available: ${formatNaira(bal)}.`)
  const pairId = uid()
  return [
    makeEntry({ boxId: fromId, kind: 'transfer_out', amount: -amount, reason, date, pairId }),
    makeEntry({ boxId: toId, kind: 'transfer_in', amount, reason, date, pairId }),
  ]
}
/** Signed correction. Cannot push a box below zero. */
export function adjust(entries: BoxEntry[], boxId: string, signedAmount: number, date: string, reason: string): BoxEntry[] {
  if (!Number.isInteger(signedAmount) || signedAmount === 0) throw new LedgerError('Adjustment must be a non-zero amount.')
  assertDate(date)
  if (!reason.trim()) throw new LedgerError('Please explain the adjustment.')
  if (boxBalance(entries, boxId) + signedAmount < 0) throw new LedgerError('Adjustment would make the balance negative.')
  return [makeEntry({ boxId, kind: 'adjustment', amount: signedAmount, reason: reason.trim(), date })]
}

export interface BoxStats { balance: number; initial: number; deposits: number; withdrawals: number; allocated: number }
export function boxStats(entries: BoxEntry[], boxId: string): BoxStats {
  const es = entries.filter(e => e.boxId === boxId)
  const sum = (f: (e: BoxEntry) => boolean) => es.filter(f).reduce((s, e) => s + e.amount, 0)
  const first = [...es].sort((a, b) => a.createdAt - b.createdAt).find(e => e.kind === 'allocation')
  return {
    balance: sum(() => true),
    initial: first?.amount ?? 0,
    allocated: sum(e => e.kind === 'allocation'),
    deposits: sum(e => e.amount > 0 && e.kind !== 'allocation'),
    withdrawals: 0 - sum(e => e.amount < 0),
  }
}

export interface MonthSummary {
  month: string; income: number; allocated: number; expenses: number; boxSpending: number
  totalSpent: number; boxBalances: number; unallocated: number; remaining: number
}
/** Spending = recorded expenses + box withdrawals. Allocations/transfers/deposits never count as spending. */
export function monthSummary(month: string, entries: BoxEntry[], incomes: Income[], expenses: Expense[], openingBalance = 0): MonthSummary {
  const inM = (d: string) => monthOf(d) === month
  const income = incomes.filter(i => inM(i.date)).reduce((s, i) => s + i.amount, 0)
  const allocated = entries.filter(e => inM(e.date) && e.kind === 'allocation').reduce((s, e) => s + e.amount, 0)
  const boxSpending = -entries.filter(e => inM(e.date) && SPEND_KINDS.includes(e.kind)).reduce((s, e) => s + e.amount, 0)
  // Expenses linked to a box are already represented by that box's withdrawal; avoid double counting.
  const expenseSum = expenses.filter(e => inM(e.date) && !e.boxId).reduce((s, e) => s + e.amount, 0)
  const totalSpent = expenseSum + boxSpending
  const boxBalances = entries.filter(e => monthOf(e.date) <= month).reduce((s, e) => s + e.amount, 0)
  const unallocated = openingBalance + income - allocated - expenseSum
  return { month, income, allocated, expenses: expenseSum, boxSpending, totalSpent, boxBalances, unallocated, remaining: unallocated + boxBalances }
}
