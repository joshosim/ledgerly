import { useMemo, useState } from 'react'
import { Plus, Wallet, Receipt } from 'lucide-react'
import { useStore, todayStr } from '../store/store'
import { toKobo, formatNaira, monthOf, boxBalance, monthSummary } from '../domain/ledger'
import { Card, Modal, Field, Err, PageHead, Empty } from '../components/ui'
import { useSubmit } from '../components/BoxModals'
import { BarChart, Donut } from '../components/charts'
import { INCOME_SOURCES, EXPENSE_CATEGORIES, BOX_COLORS, monthLabel } from '../lib/ui'
const amt = (s: string) => { const n = Number(s.replace(/,/g, '')); return Number.isFinite(n) ? toKobo(n) : NaN }

export function MonthPicker() {
  const { month, setMonth } = useStore()
  return <input type="month" aria-label="Month" className="input !w-auto" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
}

export function Income() {
  const s = useStore(); const [open, setOpen] = useState(false)
  const rows = s.incomes.filter(i => monthOf(i.date) === s.month).sort((a, b) => b.date.localeCompare(a.date))
  const total = rows.reduce((t, i) => t + i.amount, 0)
  return <div><PageHead title="Income" sub={`${monthLabel(s.month)} · ${formatNaira(total)} received`} right={<div className="flex gap-2"><MonthPicker /><button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={16} />Add income</button></div>} />
    {rows.length === 0 ? <Empty icon={<Wallet />} title="No income this month" body="Record salary, freelance payments or gifts, and split them straight into your boxes." action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Add income</button>} /> :
      <Card className="overflow-hidden">{rows.map(i => <div key={i.id} className="flex items-center gap-4 px-5 py-4 border-b border-white/5 last:border-0"><div className="w-10 h-10 rounded-xl grid place-items-center bg-emerald-400/10 text-emerald-300"><Wallet size={18} /></div>
        <div className="flex-1"><div className="font-medium">{i.source}</div><div className="text-xs text-white/40">{i.date}{i.description ? ` · ${i.description}` : ''}</div></div><div className="num font-semibold text-emerald-300">+{formatNaira(i.amount)}</div></div>)}</Card>}
    {open && <IncomeForm onClose={() => setOpen(false)} />}</div>
}

function IncomeForm({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [amount, setAmount] = useState(''); const [source, setSource] = useState(INCOME_SOURCES[0]); const [date, setDate] = useState(todayStr()); const [desc, setDesc] = useState('')
  const [alloc, setAlloc] = useState<Record<string, string>>({}); const { err, busy, submit } = useSubmit()
  const boxes = s.boxes.filter(b => !b.archived); const k = amt(amount) || 0
  const used = Object.values(alloc).reduce((t, v) => t + (amt(v) || 0), 0)
  return <Modal open onClose={onClose} title="Add income"><form onSubmit={e => { e.preventDefault(); submit(() => s.addIncome({ amount: amt(amount), source, date, description: desc }, Object.entries(alloc).map(([boxId, v]) => ({ boxId, amount: amt(v) || 0 }))), onClose) }}>
    <Err msg={err} /><Field label="Amount (₦)"><input autoFocus inputMode="decimal" className="input" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
    <div className="grid grid-cols-2 gap-3"><Field label="Source"><select className="input" value={source} onChange={e => setSource(e.target.value)}>{INCOME_SOURCES.map(x => <option key={x}>{x}</option>)}</select></Field><Field label="Date"><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></Field></div>
    <Field label="Description"><input className="input" value={desc} onChange={e => setDesc(e.target.value)} /></Field>
    {boxes.length > 0 && <div className="mb-4"><div className="label mb-2">Allocate to boxes <span className="normal-case tracking-normal text-white/40">· unallocated: {formatNaira(Math.max(0, k - used))}</span></div>
      <div className="space-y-2 max-h-48 overflow-auto">{boxes.map(b => <div key={b.id} className="flex items-center gap-3"><i className="w-2.5 h-2.5 rounded-full" style={{ background: b.color }} /><span className="flex-1 text-sm">{b.name}</span><input inputMode="decimal" placeholder="0" className="input !w-32 !py-2" value={alloc[b.id] ?? ''} onChange={e => setAlloc(a => ({ ...a, [b.id]: e.target.value }))} /></div>)}</div></div>}
    <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button disabled={busy} className="btn btn-primary">Save income</button></div></form></Modal>
}

export function Expenses() {
  const s = useStore(); const [open, setOpen] = useState(false); const [cat, setCat] = useState('')
  const inM = s.expenses.filter(e => monthOf(e.date) === s.month)
  const rows = inM.filter(e => !cat || e.category === cat).sort((a, b) => b.date.localeCompare(a.date))
  const byCat = useMemo(() => EXPENSE_CATEGORIES.map((c, i) => ({ label: c, value: inM.filter(e => e.category === c).reduce((t, e) => t + e.amount, 0), color: BOX_COLORS[i % BOX_COLORS.length] })).filter(d => d.value > 0), [inM])
  return <div><PageHead title="Expenses" sub={`${monthLabel(s.month)} · ${formatNaira(inM.reduce((t, e) => t + e.amount, 0))} spent`} right={<div className="flex gap-2"><MonthPicker /><button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={16} />Add expense</button></div>} />
    <div className="grid lg:grid-cols-[1fr_320px] gap-5">
      <div><div className="flex gap-1.5 flex-wrap mb-3">{['', ...EXPENSE_CATEGORIES].map(c => <button key={c} onClick={() => setCat(c)} className="text-xs px-3 py-1.5 rounded-full" style={{ background: cat === c ? 'linear-gradient(135deg,#8B5CF6,#4F7CFF)' : 'rgba(255,255,255,.06)' }}>{c || 'All'}</button>)}</div>
        {rows.length === 0 ? <Empty icon={<Receipt />} title="No expenses found" body="Nothing recorded for this filter and month." action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Add expense</button>} /> :
          <Card className="overflow-hidden">{rows.map(e => <div key={e.id} className="flex items-center gap-4 px-5 py-3.5 border-b border-white/5 last:border-0"><div className="flex-1"><div className="font-medium">{e.category}</div><div className="text-xs text-white/40">{e.date}{e.description ? ` · ${e.description}` : ''}{e.boxId ? ` · from ${s.boxes.find(b => b.id === e.boxId)?.name}` : ''}</div></div><div className="num font-semibold text-rose-300">−{formatNaira(e.amount)}</div></div>)}</Card>}</div>
      <Card className="p-5 h-fit"><div className="label mb-3">Where it goes</div><div className="grid place-items-center"><Donut data={byCat} /></div>
        <div className="mt-4 space-y-1.5">{byCat.map(d => <div key={d.label} className="flex items-center text-sm gap-2"><i className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} /><span className="flex-1">{d.label}</span><span className="num text-white/60">{formatNaira(d.value)}</span></div>)}</div></Card>
    </div>{open && <ExpenseForm onClose={() => setOpen(false)} />}</div>
}

function ExpenseForm({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [amount, setAmount] = useState(''); const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]); const [date, setDate] = useState(todayStr()); const [desc, setDesc] = useState(''); const [boxId, setBoxId] = useState('')
  const { err, busy, submit } = useSubmit()
  return <Modal open onClose={onClose} title="Add expense"><form onSubmit={e => { e.preventDefault(); submit(() => s.addExpense({ amount: amt(amount), category, date, description: desc, boxId: boxId || undefined }), onClose) }}>
    <Err msg={err} /><Field label="Amount (₦)"><input autoFocus inputMode="decimal" className="input" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
    <div className="grid grid-cols-2 gap-3"><Field label="Category"><select className="input" value={category} onChange={e => setCategory(e.target.value)}>{EXPENSE_CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></Field><Field label="Date"><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></Field></div>
    <Field label="Description"><input className="input" value={desc} onChange={e => setDesc(e.target.value)} /></Field>
    <Field label="Pay from a box (optional)" hint="Withdraws from the box and records it once — never double counted."><select className="input" value={boxId} onChange={e => setBoxId(e.target.value)}><option value="">Not from a box</option>{s.boxes.filter(b => !b.archived).map(b => <option key={b.id} value={b.id}>{b.name} ({formatNaira(boxBalance(s.entries, b.id))})</option>)}</select></Field>
    <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button disabled={busy} className="btn btn-primary">Save expense</button></div></form></Modal>
}
