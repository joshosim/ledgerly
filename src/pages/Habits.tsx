import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Check, Flame, Lock, Target, Archive, Sparkles, Bell } from 'lucide-react'
import { useStore } from '../store/store'
import * as H from '../domain/habits'
import { Card, Modal, Field, Err, PageHead, Empty, Confirm } from '../components/ui'
import { useSubmit } from '../components/BoxModals'
import { BOX_COLORS } from '../lib/ui'

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const SUGGEST = ['Bible study', 'Prayer', 'Coding', 'Reading', 'Exercise', 'Learn something new', 'Personal development']

/** GitHub-style grid. Done = filled. Today = the only tickable cell. Past misses stay empty and locked. */
export function HabitGrid({ habit, done, today, weeks = 30, onToggleToday }: { habit: H.Habit; done: Set<string>; today: string; weeks?: number; onToggleToday?: () => void }) {
  const cols = H.heatmap(habit, done, today, weeks)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = box.current; if (el) el.scrollLeft = el.scrollWidth }, [weeks, today])   // show the most recent weeks first
  return <div ref={box} className="overflow-x-auto pb-1"><div className="flex gap-[3px]" role="grid" aria-label={`${habit.name} activity`}>
    {cols.map((col, ci) => <div key={ci} className="flex flex-col gap-[3px]" role="row">{col.map(c => {
      const isToday = c.date === today
      const bg = c.state === 'done' ? habit.color : c.state === 'missed' ? 'rgba(248,113,113,.16)' : c.state === 'today' ? 'rgba(255,255,255,.08)' : c.state === 'future' ? 'rgba(255,255,255,.03)' : c.state === 'off' ? 'transparent' : 'rgba(255,255,255,.025)'
      const label = `${c.date}: ${c.state === 'done' ? 'completed' : c.state === 'missed' ? 'missed (locked)' : c.state === 'today' ? 'today — click to complete' : c.state}`
      return <button key={c.date} role="gridcell" title={label} aria-label={label} disabled={!isToday || !onToggleToday} onClick={isToday ? onToggleToday : undefined}
        className="cell" style={{ background: bg, border: isToday ? `1.5px solid ${habit.color}` : c.state === 'off' ? '1px dashed rgba(255,255,255,.06)' : '1px solid rgba(255,255,255,.03)', boxShadow: c.state === 'done' ? `0 0 8px ${habit.color}66` : 'none', cursor: isToday ? 'pointer' : 'default' }} />
    })}</div>)}</div></div>
}

export function Habits() {
  const s = useStore(); const [adding, setAdding] = useState(false); const [arch, setArch] = useState<string | null>(null); const [rem, setRem] = useState<{ id: string; v: string } | null>(null); const [remErr, setRemErr] = useState<string>()
  const habits = s.habits.filter(h => !h.archived); const today = s.today
  const week = Array.from({ length: 7 }, (_, i) => H.addDays(today, i - H.parseYmd(today).getDay()))
  const setOf = (id: string) => new Set(s.logs.filter(l => l.habitId === id).map(l => l.date))
  const scheduledToday = habits.filter(h => h.weekdays.includes(H.parseYmd(today).getDay()))
  const doneToday = scheduledToday.filter(h => setOf(h.id).has(today)).length
  return <div>
    <PageHead title="Habits" sub="Only today can be ticked. Once a day passes, it's locked — done stays done, missed stays missed." right={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} />New habit</button>} />
    {habits.length === 0 ? <Empty icon={<Target />} title="Start your first habit" body="Prayer, Bible study, coding, reading, exercise — pick one and show up today." action={<button className="btn btn-primary" onClick={() => setAdding(true)}>Create habit</button>} /> : <>
      <Card className="p-4 md:p-5 mb-5 flex items-center gap-5 md:gap-6">
        <div className="relative w-20 h-20"><svg viewBox="0 0 36 36" className="-rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
          <motion.circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#g)" strokeWidth="3" strokeLinecap="round" strokeDasharray="97.4" initial={{ strokeDashoffset: 97.4 }} animate={{ strokeDashoffset: 97.4 * (1 - (scheduledToday.length ? doneToday / scheduledToday.length : 0)) }} transition={{ duration: .9 }} />
          <defs><linearGradient id="g"><stop stopColor="#8B5CF6" /><stop offset="1" stopColor="#4F7CFF" /></linearGradient></defs></svg>
          <div className="absolute inset-0 grid place-items-center font-semibold num">{doneToday}/{scheduledToday.length}</div></div>
        <div><div className="label">Today</div><div className="text-xl font-semibold">{scheduledToday.length && doneToday === scheduledToday.length ? 'All done — well played.' : `${scheduledToday.length - doneToday} to go`}</div></div>
      </Card>
      <div className="space-y-4">{habits.map(h => { const done = setOf(h.id); const st = H.streaks(h, done, today); const isDone = done.has(today); const sched = h.weekdays.includes(H.parseYmd(today).getDay())
        const rate30 = H.completionRate(h, done, H.addDays(today, -29), today)
        return <Card key={h.id} className="p-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 mb-4">
            <motion.button aria-label={isDone ? `Undo ${h.name} for today` : `Complete ${h.name} today`} aria-pressed={isDone} disabled={!sched} whileTap={{ scale: .9 }} onClick={() => s.toggleHabit(h.id)}
              className="w-12 h-12 rounded-2xl grid place-items-center shrink-0 transition disabled:opacity-30" style={{ background: isDone ? `linear-gradient(135deg,${h.color},${h.color}aa)` : 'rgba(255,255,255,.06)', boxShadow: isDone ? `0 8px 24px -6px ${h.color}` : 'none', border: `1px solid ${isDone ? 'transparent' : 'rgba(255,255,255,.1)'}` }}>
              <AnimatePresence mode="wait">{isDone ? <motion.span key="d" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}><Check size={22} strokeWidth={3} /></motion.span> : <motion.span key="n" exit={{ scale: 0 }} className="w-3 h-3 rounded-full" style={{ background: h.color }} />}</AnimatePresence></motion.button>
            <div className="flex-1 min-w-0"><div className="font-semibold">{h.name}</div><div className="text-xs text-white/40">{sched ? (isDone ? 'Completed today' : 'Not done yet') : 'Rest day'} · {h.weekdays.length === 7 ? 'Every day' : h.weekdays.map(d => DAYS[d]).join(' ')}{h.reminder ? ` · ⏰ ${h.reminder}` : ''}</div></div>
            <div className="flex gap-5 text-center w-full sm:w-auto justify-around sm:justify-start order-last sm:order-none"><div><div className="flex items-center gap-1 justify-center font-semibold num"><Flame size={15} className="text-orange-400" />{st.current}</div><div className="label !text-[9px]">streak</div></div>
              <div><div className="font-semibold num">{st.best}</div><div className="label !text-[9px]">best</div></div><div><div className="font-semibold num">{Math.round(rate30 * 100)}%</div><div className="label !text-[9px]">30 days</div></div></div>
            <button aria-label={`Reminder for ${h.name}`} className="p-2 rounded-lg hover:bg-white/10" style={{ color: h.reminder ? h.color : 'rgba(255,255,255,.4)' }} onClick={() => { setRem(rem?.id === h.id ? null : { id: h.id, v: h.reminder ?? '07:00' }); setRemErr(undefined) }}><Bell size={16} /></button>
            <button aria-label="Archive habit" className="p-2 rounded-lg hover:bg-white/10 text-white/40" onClick={() => setArch(h.id)}><Archive size={16} /></button>
          </div>
          {rem?.id === h.id && <div className="flex flex-wrap items-center gap-2 mb-4 p-3 rounded-xl" style={{ background: 'rgba(255,255,255,.04)' }}><span className="text-sm text-white/70">Remind me at</span><input type="time" aria-label="Reminder time" className="input !w-36 !py-2" value={rem.v} onChange={e => setRem({ id: h.id, v: e.target.value })} />
            <button className="btn btn-primary !py-2" onClick={async () => { try { await s.setHabitReminder(h.id, rem.v); setRem(null) } catch (e) { setRemErr((e as Error).message) } }}>Save</button>
            {h.reminder && <button className="btn btn-ghost !py-2" onClick={async () => { await s.setHabitReminder(h.id, undefined); setRem(null) }}>Remove</button>}
            {remErr && <span role="alert" className="text-sm text-red-300">{remErr}</span>}
            {s.settings.notif_on !== '1' && <span className="text-xs text-amber-300 w-full">Notifications are off — turn them on in Settings to receive this.</span>}</div>}
          <div className="flex gap-1 mb-4">{week.map((d, i) => { const state = H.dayState(h, done, d, today); return <div key={d} className="flex-1 text-center"><div className="label !text-[9px] mb-1">{DAYS[i]}</div>
            <div className="h-8 rounded-lg grid place-items-center text-xs" style={{ background: state === 'done' ? h.color : state === 'missed' ? 'rgba(248,113,113,.14)' : 'rgba(255,255,255,.04)', border: state === 'today' ? `1.5px solid ${h.color}` : '1px solid transparent', opacity: state === 'off' ? .3 : 1 }}>{state === 'done' ? <Check size={14} /> : state === 'missed' ? <Lock size={11} className="opacity-60" /> : ''}</div></div> })}</div>
          <HabitGrid habit={h} done={done} today={today} onToggleToday={() => s.toggleHabit(h.id)} />
          <div className="flex gap-4 mt-3 text-[11px] text-white/40"><span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-1" style={{ background: h.color }} />Done</span><span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-1" style={{ background: 'rgba(248,113,113,.3)' }} />Missed (locked)</span><span><i className="inline-block w-2.5 h-2.5 rounded-sm mr-1 border" style={{ borderColor: h.color }} />Today</span></div>
        </Card> })}</div></>}
    {adding && <HabitForm onClose={() => setAdding(false)} />}
    <Confirm open={!!arch} onClose={() => setArch(null)} title="Archive habit?" body="It disappears from this page but your history is kept." confirmLabel="Archive" danger onConfirm={() => arch && s.archiveHabit(arch)} />
  </div>
}

function HabitForm({ onClose }: { onClose: () => void }) {
  const s = useStore(); const [name, setName] = useState(''); const [color, setColor] = useState(BOX_COLORS[0]); const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]); const [rem, setRem] = useState('')
  const { err, busy, submit } = useSubmit()
  return <Modal open onClose={onClose} title="New habit"><form onSubmit={e => { e.preventDefault(); submit(() => s.addHabit({ name, color, icon: 'target', weekdays: days, reminder: rem || undefined }), onClose) }}>
    <Err msg={err} /><Field label="Name"><input autoFocus className="input" value={name} onChange={e => setName(e.target.value)} /></Field>
    <div className="flex flex-wrap gap-1.5 -mt-2 mb-4">{SUGGEST.map(p => <button type="button" key={p} onClick={() => setName(p)} className="text-xs px-2.5 py-1 rounded-full" style={{ background: 'rgba(255,255,255,.06)' }}>{p}</button>)}</div>
    <Field label="Colour"><div className="flex gap-2">{BOX_COLORS.map(c => <button type="button" aria-label={c} key={c} onClick={() => setColor(c)} className="w-8 h-8 rounded-full" style={{ background: c, outline: color === c ? '2px solid white' : 'none', outlineOffset: 2 }} />)}</div></Field>
    <Field label="Days"><div className="flex gap-1.5">{DAYS.map((d, i) => <button type="button" key={i} aria-pressed={days.includes(i)} onClick={() => setDays(x => x.includes(i) ? x.filter(y => y !== i) : [...x, i])} className="w-9 h-9 rounded-xl text-sm font-semibold" style={{ background: days.includes(i) ? color : 'rgba(255,255,255,.06)' }}>{d}</button>)}</div></Field>
    <Field label="Reminder time (optional)" hint="Shown on the card; native notifications arrive with the desktop build."><input type="time" className="input" value={rem} onChange={e => setRem(e.target.value)} /></Field>
    <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button disabled={busy} className="btn btn-primary"><Sparkles size={15} />Create</button></div></form></Modal>
}
