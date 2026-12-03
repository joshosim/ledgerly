import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence, useReducedMotion, animate } from 'framer-motion'
import { X, AlertTriangle } from 'lucide-react'
import { formatNaira } from '../domain/ledger'
import { cx } from '../lib/ui'

export function Money({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion(); const [shown, setShown] = useState(value); const from = useRef(value)
  useEffect(() => {
    if (reduce) { setShown(value); from.current = value; return }
    const c = animate(from.current, value, { duration: 0.8, ease: [0.22, 1, 0.36, 1], onUpdate: v => { from.current = v; setShown(Math.round(v)) } })
    return () => c.stop()
  }, [value, reduce])
  return <span className={cx('num', className)}>{formatNaira(shown)}</span>
}

export const Card = ({ children, className, ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) =>
  <div {...p} className={cx('glass', className)}>{children}</div>

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [open, onClose])
  return <AnimatePresence>{open && (
    <motion.div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ y: 40, scale: .98, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, scale: .98, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className={cx('glass relative w-full max-h-[92dvh] overflow-auto p-5 md:p-6 safe-b rounded-b-none md:!rounded-b-[20px]', wide ? 'md:max-w-3xl' : 'md:max-w-md')} style={{ background: 'linear-gradient(160deg,#171726,#0D0D17)' }}>
        <div className="flex items-center justify-between mb-5"><h2 className="text-lg font-semibold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10"><X size={18} /></button></div>
        {children}
      </motion.div>
    </motion.div>)}</AnimatePresence>
}

export const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) =>
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="w-11 h-6 rounded-full relative transition shrink-0" style={{ background: on ? 'linear-gradient(135deg,#8B5CF6,#4F7CFF)' : 'rgba(255,255,255,.14)' }}>
    <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: on ? 22 : 2 }} /></button>

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) =>
  <label className="block mb-4"><span className="label block mb-1.5">{label}</span>{children}{hint && <span className="text-xs text-white/40 mt-1 block">{hint}</span>}</label>

export function Err({ msg }: { msg?: string }) {
  return msg ? <div role="alert" className="flex gap-2 items-start text-sm text-red-300 bg-red-400/10 border border-red-400/20 rounded-xl px-3 py-2 mb-4"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{msg}</div> : null
}

export function Confirm({ open, title, body, confirmLabel, onConfirm, onClose, danger }: { open: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; danger?: boolean }) {
  return <Modal open={open} onClose={onClose} title={title}><p className="text-white/70 text-sm mb-6">{body}</p>
    <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      <button className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={() => { onConfirm(); onClose() }}>{confirmLabel}</button></div></Modal>
}

export const Empty = ({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) =>
  <div className="glass p-10 text-center"><div className="mx-auto w-14 h-14 rounded-2xl grid place-items-center bg-white/5 mb-4 text-violet-300">{icon}</div>
    <div className="font-semibold mb-1">{title}</div><p className="text-white/50 text-sm mb-5 max-w-sm mx-auto">{body}</p>{action}</div>

export const PageHead = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) =>
  <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-5 md:mb-6 gap-3 sm:gap-4"><div><h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight">{title}</h1>{sub && <p className="text-white/50 text-sm mt-1">{sub}</p>}</div>{right}</div>

export function Bar({ value, color = '#8B5CF6' }: { value: number; color?: string }) {
  return <div className="h-1.5 rounded-full bg-white/8 overflow-hidden" style={{ background: 'rgba(255,255,255,.08)' }}>
    <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg,${color},${color}cc)` }} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: .9, ease: [.22, 1, .36, 1] }} /></div>
}
