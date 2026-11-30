import { motion } from 'framer-motion'
import { ArrowUpRight, ArrowDownRight, Flame } from 'lucide-react'
import { useStore } from '../store/store'
import { boxStats, formatNaira, monthOf } from '../domain/ledger'
import { report } from '../domain/reports'
import * as H from '../domain/habits'
import { Card, Money, PageHead, Empty, Bar } from '../components/ui'
import { BarChart } from '../components/charts'
import { MonthPicker } from './Money'
import { Jar, fillOf, containerFor } from './Boxes'
import { monthLabel, shiftMonth } from '../lib/ui'

export function Dashboard({ go }: { go: (p: string) => void }) {
  const s = useStore(); const opening = Number(s.settings.opening_balance ?? 0)
  const r = report(s.month, s.entries, s.incomes, s.expenses, opening)
  const boxes = s.boxes.filter(b => !b.archived)
  const savingsBox = boxes.find(b => /saving/i.test(b.name)); const savings = savingsBox ? boxStats(s.entries, savingsBox.id).balance : 0
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(s.month, i - 5))
  const chart = months.map(m => ({ label: monthLabel(m).slice(0, 3), value: report(m, s.entries, s.incomes, s.expenses, opening).totalSpent, color: m === s.month ? '#8B5CF6' : '#4F7CFF88' }))
  const recent = [
    ...s.incomes.map(i => ({ id: i.id, date: i.date, t: i.createdAt, label: i.source, sub: 'Income', amount: i.amount })),
    ...s.entries.filter(e => e.kind === 'withdrawal').map(e => ({ id: e.id, date: e.date, t: e.createdAt, label: e.reason, sub: s.boxes.find(b => b.id === e.boxId)?.name ?? '', amount: e.amount })),
    ...s.expenses.filter(e => !e.boxId).map(e => ({ id: e.id, date: e.date, t: e.createdAt, label: e.description || e.category, sub: e.category, amount: -e.amount })),
  ].filter(x => monthOf(x.date) === s.month).sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t).slice(0, 7)
  const habits = s.habits.filter(h => !h.archived)
  const bestStreak = Math.max(0, ...habits.map(h => H.streaks(h, new Set(s.logs.filter(l => l.habitId === h.id).map(l => l.date)), s.today).current))
  const progress = r.income ? Math.min(1, r.totalSpent / r.income) : 0
  const stat = (label: string, v: number, tone = '') => <Card className="p-4"><div className="label mb-1.5">{label}</div><Money value={v} className={`text-xl font-semibold ${tone}`} /></Card>
  return <div>
    <PageHead title="Overview" sub={monthLabel(s.month)} right={<MonthPicker />} />
    <div className="grid lg:grid-cols-[1.35fr_1fr] gap-5 mb-5">
      <Card className="p-5 md:p-7 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-72 h-72 rounded-full blur-3xl opacity-40" style={{ background: 'radial-gradient(#8B5CF6,transparent 70%)' }} />
        <div className="relative flex items-center gap-4"><div className="flex-1">
          <div className="label">Total available money</div><Money value={r.end} className="text-4xl md:text-5xl font-semibold font-display block my-2" />
          <div className="text-sm text-white/50 mb-5">Started the month with <b className="text-white/80">{formatNaira(r.start)}</b></div>
          <div className="flex justify-between text-xs text-white/50 mb-1.5"><span>Spent {formatNaira(r.totalSpent)} of {formatNaira(r.income)} income</span><span className="num">{Math.round(progress * 100)}%</span></div><Bar value={progress} color={progress > .9 ? '#F87171' : '#8B5CF6'} />
          <div className="flex gap-2 mt-5"><button className="btn btn-primary" onClick={() => go('boxes')}>Open boxes</button><button className="btn btn-ghost" onClick={() => go('income')}>Add income</button></div></div>
          <div className="w-44 hidden md:block shrink-0">{boxes[0] ? <Jar fill={fillOf(boxStats(s.entries, boxes[0].id))} color={boxes[0].color} h={210} style={containerFor(boxes[0])} /> : null}</div></div>
      </Card>
      <Card className="p-5"><div className="label mb-3">Monthly spending</div><BarChart data={chart} /></Card>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">{stat('Income', r.income, 'text-emerald-300')}{stat('Expenses', r.totalSpent, 'text-rose-300')}{stat('Allocated', r.allocated)}{stat('In boxes', r.inBoxes)}{stat('Remaining', r.free)}{stat('Savings', savings)}</div>
    <div className="grid lg:grid-cols-[1.35fr_1fr] gap-5">
      <Card className="p-5"><div className="label mb-3">Recent transactions</div>
        {recent.length === 0 ? <div className="text-sm text-white/40 py-6 text-center">Nothing recorded for {monthLabel(s.month)} yet.</div> : recent.map(t => <div key={t.id} className="flex items-center gap-3 py-2.5 border-b border-white/5 last:border-0">
          <div className={`w-8 h-8 rounded-lg grid place-items-center ${t.amount > 0 ? 'bg-emerald-400/10 text-emerald-300' : 'bg-rose-400/10 text-rose-300'}`}>{t.amount > 0 ? <ArrowDownRight size={16} /> : <ArrowUpRight size={16} />}</div>
          <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{t.label}</div><div className="text-xs text-white/40">{t.sub} · {t.date}</div></div><div className={`num text-sm font-semibold ${t.amount > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{t.amount > 0 ? '+' : '−'}{formatNaira(Math.abs(t.amount))}</div></div>)}</Card>
      <Card className="p-5"><div className="label mb-3">Habits today</div>
        {habits.length === 0 ? <div className="text-sm text-white/40 py-6 text-center">No habits yet.</div> : <>
          <div className="flex items-center gap-2 mb-3 text-sm"><Flame className="text-orange-400" size={18} /><b>{bestStreak}</b><span className="text-white/50">day best current streak</span></div>
          {habits.slice(0, 5).map(h => { const done = s.logs.some(l => l.habitId === h.id && l.date === s.today); return <div key={h.id} className="flex items-center gap-2 py-1.5 text-sm"><i className="w-2.5 h-2.5 rounded-full" style={{ background: h.color, opacity: done ? 1 : .35 }} /><span className="flex-1">{h.name}</span><span className="text-xs text-white/40">{done ? 'Done' : 'Pending'}</span></div> })}
          <button className="btn btn-ghost mt-3 w-full justify-center" onClick={() => go('habits')}>Open habits</button></>}</Card>
    </div></div>
}
