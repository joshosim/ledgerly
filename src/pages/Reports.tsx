import { useState } from 'react'
import { useStore } from '../store/store'
import { report } from '../domain/reports'
import { formatNaira } from '../domain/ledger'
import { Card, PageHead } from '../components/ui'
import { Donut, BarChart } from '../components/charts'
import { MonthPicker } from './Money'
import { monthLabel, shiftMonth, EXPENSE_CATEGORIES, BOX_COLORS } from '../lib/ui'

export function Reports() {
  const s = useStore(); const [cmp, setCmp] = useState(shiftMonth(s.month, -1)); const op = Number(s.settings.opening_balance ?? 0)
  const R = (m: string) => report(m, s.entries, s.incomes, s.expenses, op)
  const a = R(s.month), b = R(cmp)
  const spendBy = (m: string) => { const map = new Map<string, number>(); s.expenses.filter(e => e.date.startsWith(m) && !e.boxId).forEach(e => map.set(e.category, (map.get(e.category) ?? 0) + e.amount))
    s.entries.filter(e => e.date.startsWith(m) && e.kind === 'withdrawal').forEach(e => { const n = s.boxes.find(x => x.id === e.boxId)?.name ?? 'Box'; map.set(n, (map.get(n) ?? 0) - e.amount) }); return map }
  const A = spendBy(s.month), B = spendBy(cmp); const cats = [...new Set([...A.keys(), ...B.keys()])]
  const rows: [string, keyof typeof a][] = [['Starting balance', 'start'], ['Total income', 'income'], ['Total expenditure', 'totalSpent'], ['Allocated this month', 'allocated'], ['Money in boxes', 'inBoxes'], ['Remaining (unallocated)', 'free'], ['Closing balance', 'end']]
  return <div><PageHead title="Monthly report" sub={monthLabel(s.month)} right={<MonthPicker />} />
    <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5 mb-5">
      <Card className="p-5"><div className="label mb-3">Summary</div>{rows.map(([l, k]) => <div key={k} className="flex justify-between py-2.5 border-b border-white/5 last:border-0"><span className="text-white/70">{l}</span><span className="num font-semibold">{formatNaira(a[k] as number)}</span></div>)}</Card>
      <Card className="p-5"><div className="label mb-3">Spending breakdown</div><div className="grid place-items-center"><Donut data={cats.map((c, i) => ({ label: c, value: A.get(c) ?? 0, color: BOX_COLORS[i % BOX_COLORS.length] })).filter(d => d.value > 0)} /></div></Card></div>
    <Card className="p-5"><div className="flex items-center justify-between mb-4"><div className="label">Compare with</div><input type="month" aria-label="Compare month" className="input !w-auto" value={cmp} onChange={e => e.target.value && setCmp(e.target.value)} /></div>
      <div className="overflow-x-auto"><table className="w-full text-sm min-w-[460px]"><thead><tr className="text-left text-white/40 text-xs uppercase tracking-wider"><th className="pb-2">Category</th><th className="pb-2 text-right">{monthLabel(s.month)}</th><th className="pb-2 text-right">{monthLabel(cmp)}</th><th className="pb-2 text-right">Change</th></tr></thead>
        <tbody>{[['Income', a.income, b.income], ['Total spent', a.totalSpent, b.totalSpent], ...cats.map(c => [c, A.get(c) ?? 0, B.get(c) ?? 0])].map(([l, x, y]) => { const d = (x as number) - (y as number)
          return <tr key={l as string} className="border-t border-white/5"><td className="py-2.5">{l}</td><td className="num text-right">{formatNaira(x as number)}</td><td className="num text-right text-white/60">{formatNaira(y as number)}</td><td className={`num text-right ${d === 0 ? 'text-white/30' : (l === 'Income' ? d > 0 : d < 0) ? 'text-emerald-300' : 'text-rose-300'}`}>{d > 0 ? '+' : d < 0 ? '−' : ''}{formatNaira(Math.abs(d))}</td></tr> })}</tbody></table></div></Card></div>
}
