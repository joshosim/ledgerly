import { lazy, Suspense, useState, Component, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Plus, ArrowDownToLine, ArrowUpFromLine, Pencil, ArrowLeftRight, Wrench, PackageOpen, Archive } from 'lucide-react'
import { useStore } from '../store/store'
import { boxStats, formatNaira } from '../domain/ledger'
import { Card, Money, Modal, PageHead, Empty, Bar, Confirm } from '../components/ui'
import { BoxFormModal, MoneyModal } from '../components/BoxModals'
const Jar3D = lazy(() => import('../components/Jar3D'))

export const fillOf = (s: ReturnType<typeof boxStats>) => { const inflow = s.allocated + s.deposits; return inflow ? Math.max(0, s.balance) / inflow : 0 }
const KIND: Record<string, string> = { allocation: 'Allocation', deposit: 'Deposit', withdrawal: 'Withdrawal', transfer_in: 'Transfer in', transfer_out: 'Transfer out', adjustment: 'Adjustment' }
const Flat = ({ fill, color, h }: { fill: number; color: string; h: number }) => <div style={{ height: h }} className="grid place-items-center"><div className="w-20 h-28 rounded-b-3xl rounded-t-lg border border-white/20 relative overflow-hidden"><div className="absolute bottom-0 inset-x-0" style={{ height: `${fill * 100}%`, background: `linear-gradient(${color},${color}66)`, transition: 'height .8s' }} /></div></div>
class Safe extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true } }; render() { return this.state.bad ? this.props.fallback : this.props.children } }
// If WebGL is unavailable or crashes, fall back to a flat jar instead of taking the app down.
import type { ContainerStyle } from '../components/Jar3D'
import type { Box } from '../domain/ledger'
export const STYLES: ContainerStyle[] = ['jar', 'chest', 'safe', 'piggy']
export const STYLE_LABEL: Record<ContainerStyle, string> = { jar: 'Glass jar', chest: 'Clear chest', safe: 'Glass safe', piggy: 'Piggy bank' }
/** Container style is stored in box.icon; older boxes fall back to a sensible default by name. */
export const containerFor = (b?: Box): ContainerStyle => {
  if (!b) return 'jar'
  if ((STYLES as string[]).includes(b.icon)) return b.icon as ContainerStyle
  if (/saving/i.test(b.name)) return 'piggy'
  if (/offering|tithe/i.test(b.name)) return 'chest'
  if (/rent/i.test(b.name)) return 'safe'
  return 'jar'
}
// If WebGL is unavailable or crashes, fall back to a flat jar instead of taking the app down.
export const Jar = ({ fill, color, h, style = 'jar', interactive = false }: { fill: number; color: string; h: number; style?: ContainerStyle; interactive?: boolean }) => <Safe fallback={<Flat fill={fill} color={color} h={h} />}><Suspense fallback={<div style={{ height: h }} />}><Jar3D fill={fill} color={color} height={h} style={style} interactive={interactive} /></Suspense></Safe>

export function Boxes() {
  const s = useStore(); const [creating, setCreating] = useState(false); const [open, setOpen] = useState<string | null>(null)
  const boxes = s.boxes.filter(b => !b.archived)
  return <div>
    <PageHead title="Money boxes" sub="Every naira has a home. Allocating and transferring never count as spending." right={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} />New box</button>} />
    {boxes.length === 0 ? <Empty icon={<PackageOpen />} title="No boxes yet" body="Create your first box — Tithe, Offering, Transport, Savings — and give it an allocation." action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Create a box</button>} /> :
      <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,240px),1fr))' }}>
        {boxes.map((b, i) => { const st = boxStats(s.entries, b.id); const f = fillOf(st)
          return <motion.button key={b.id} onClick={() => setOpen(b.id)} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }} whileHover={{ y: -6 }} className="glass p-4 text-left relative overflow-hidden" aria-label={`Open ${b.name}`}>
            <div className="absolute inset-0 opacity-40 pointer-events-none" style={{ background: `radial-gradient(240px 160px at 50% 30%, ${b.color}33, transparent 70%)` }} />
            {i < 8 ? <Jar fill={f} color={b.color} h={200} style={containerFor(b)} /> : <div className="h-[190px] grid place-items-center"><div className="w-20 h-28 rounded-b-3xl rounded-t-lg border border-white/20 relative overflow-hidden"><div className="absolute bottom-0 inset-x-0" style={{ height: `${f * 100}%`, background: `linear-gradient(${b.color},${b.color}66)` }} /></div></div>}
            <div className="relative"><div className="label mb-1">{b.name}</div><Money value={st.balance} className="text-2xl font-semibold block" />
              <div className="mt-3"><Bar value={f} color={b.color} /></div><div className="text-xs text-white/40 mt-1.5">{Math.round(f * 100)}% remaining of {formatNaira(st.allocated + st.deposits)}</div></div>
          </motion.button> })}
      </div>}
    {creating && <BoxFormModal onClose={() => setCreating(false)} />}
    {open && <BoxDetail id={open} onClose={() => setOpen(null)} />}
  </div>
}

function BoxDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useStore(); const box = s.boxes.find(b => b.id === id)!; const st = boxStats(s.entries, id)
  const [mode, setMode] = useState<null | 'deposit' | 'withdraw' | 'transfer' | 'adjust' | 'edit'>(null); const [arch, setArch] = useState(false)
  const rows = s.entries.filter(e => e.boxId === id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  // running balance (chronological)
  const chrono = [...rows].reverse(); let run = 0; const running = new Map(chrono.map(e => [e.id, (run += e.amount)]))
  return <><Modal open onClose={onClose} title={box.name} wide>
    <div className="grid md:grid-cols-[220px_1fr] gap-6">
      <div><Jar fill={fillOf(st)} color={box.color} h={260} style={containerFor(box)} interactive /></div>
      <div>
        <div className="label">Current balance</div><Money value={st.balance} className="text-4xl font-semibold block mb-4" />
        <div className="grid grid-cols-3 gap-2 md:gap-3 mb-5">{[['Initial allocation', st.initial], ['Total deposits', st.allocated + st.deposits - st.initial], ['Total withdrawals', st.withdrawals]].map(([l, v]) => <div key={l as string} className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,.05)' }}><div className="label !text-[10px]">{l}</div><div className="num font-semibold mt-1 text-sm md:text-base">{formatNaira(v as number)}</div></div>)}</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => setMode('deposit')}><ArrowDownToLine size={16} />Deposit</button>
          <button className="btn btn-ghost" onClick={() => setMode('withdraw')} disabled={st.balance <= 0}><ArrowUpFromLine size={16} />Withdraw</button>
          <button className="btn btn-ghost" onClick={() => setMode('transfer')} disabled={st.balance <= 0}><ArrowLeftRight size={16} />Transfer</button>
          <button className="btn btn-ghost" onClick={() => setMode('adjust')}><Wrench size={16} />Adjust</button>
          <button className="btn btn-ghost" onClick={() => setMode('edit')}><Pencil size={16} />Edit box</button>
          <button className="btn btn-danger" onClick={() => setArch(true)} disabled={st.balance !== 0} title={st.balance !== 0 ? 'Empty the box first' : ''}><Archive size={16} />Archive</button>
        </div></div></div>
    <div className="label mt-6 mb-2">Transaction history</div>
    <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,.03)' }}>
      {rows.map(e => <div key={e.id} className="flex items-center gap-3 px-4 py-3 border-b border-white/5 last:border-0">
        <div className="flex-1 min-w-0"><div className="text-sm font-medium">{KIND[e.kind]}{e.reason && e.reason !== KIND[e.kind] ? ` · ${e.reason}` : ''}</div><div className="text-xs text-white/40">{e.date}</div></div>
        <div className={`num font-semibold ${e.amount > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{e.amount > 0 ? '+' : '−'}{formatNaira(Math.abs(e.amount))}</div>
        <div className="num text-xs text-white/40 w-20 md:w-24 text-right hidden sm:block">{formatNaira(running.get(e.id)!)}</div></div>)}
      {rows.length === 0 && <div className="p-6 text-center text-sm text-white/40">No transactions yet.</div>}
    </div></Modal>
    {mode === 'edit' ? <BoxFormModal boxId={id} onClose={() => setMode(null)} /> : mode && <MoneyModal boxId={id} mode={mode} onClose={() => setMode(null)} />}
    <Confirm open={arch} onClose={() => setArch(false)} title="Archive this box?" body="The box is hidden from the grid but its full history is kept." confirmLabel="Archive" danger onConfirm={async () => { await s.editBox(id, { name: box.name, color: box.color, icon: box.icon }); const b = { ...box, archived: true }; const { q, tx } = await import('../db/db'); await tx(() => q.updateBox(b)); s.reload(); onClose() }} />
  </>
}
