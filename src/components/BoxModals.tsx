import { useState } from 'react'
import { Modal, Field, Err } from './ui'
import { useStore, todayStr } from '../store/store'
import { toKobo, formatNaira, boxBalance } from '../domain/ledger'
import { BOX_COLORS } from '../lib/ui'
import { STYLES, STYLE_LABEL, containerFor } from '../pages/Boxes'
import type { ContainerStyle } from './Jar3D'

export function useSubmit() {
  const [err, setErr] = useState<string>(); const [busy, setBusy] = useState(false)
  const submit = async (fn: () => Promise<void>, done: () => void) => {
    setErr(undefined); setBusy(true)
    try { await fn(); done() } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return { err, busy, submit, setErr }
}
const parseAmount = (s: string) => { const n = Number(s.replace(/,/g, '')); return Number.isFinite(n) ? toKobo(n) : NaN }

export function MoneyModal({ boxId, mode, onClose }: { boxId: string; mode: 'deposit' | 'withdraw' | 'adjust' | 'transfer'; onClose: () => void }) {
  const s = useStore(); const box = s.boxes.find(b => b.id === boxId)!; const bal = boxBalance(s.entries, boxId)
  const [amount, setAmount] = useState(''); const [reason, setReason] = useState(''); const [date, setDate] = useState(todayStr()); const [to, setTo] = useState(''); const [sign, setSign] = useState<'+' | '-'>('+')
  const { err, busy, submit, setErr } = useSubmit()
  const titles = { deposit: `Deposit into ${box.name}`, withdraw: `Withdraw from ${box.name}`, adjust: `Adjust ${box.name}`, transfer: `Transfer from ${box.name}` }
  const others = s.boxes.filter(b => !b.archived && b.id !== boxId)
  const go = () => submit(async () => {
    const k = parseAmount(amount); if (!(k > 0)) throw new Error('Enter an amount greater than zero.')
    if (mode === 'deposit') await s.deposit(boxId, k, date, reason)
    if (mode === 'withdraw') await s.withdraw(boxId, k, date, reason)
    if (mode === 'transfer') { if (!to) throw new Error('Choose a destination box.'); await s.transfer(boxId, to, k, date) }
    if (mode === 'adjust') await s.adjust(boxId, sign === '+' ? k : -k, date, reason)
  }, onClose)
  return <Modal open onClose={onClose} title={titles[mode]}>
    <form onSubmit={e => { e.preventDefault(); go() }}>
      <Err msg={err} />
      <div className="text-sm text-white/50 mb-4">Available: <b className="text-white">{formatNaira(bal)}</b></div>
      {mode === 'adjust' && <Field label="Direction"><div className="flex gap-2">{(['+', '-'] as const).map(x => <button type="button" key={x} onClick={() => setSign(x)} className={`btn flex-1 justify-center ${sign === x ? 'btn-primary' : 'btn-ghost'}`}>{x === '+' ? 'Increase' : 'Decrease'}</button>)}</div></Field>}
      <Field label={mode === 'withdraw' ? 'How much do you want to withdraw? (₦)' : 'Amount (₦)'}><input autoFocus inputMode="decimal" className="input" value={amount} onChange={e => { setAmount(e.target.value); setErr(undefined) }} placeholder="0.00" /></Field>
      {mode === 'transfer' && <Field label="Move to" hint="Transfers are not counted as spending."><select className="input" value={to} onChange={e => setTo(e.target.value)}><option value="">Select a box…</option>{others.map(b => <option key={b.id} value={b.id}>{b.name} ({formatNaira(boxBalance(s.entries, b.id))})</option>)}</select></Field>}
      {mode !== 'transfer' && <Field label={mode === 'withdraw' ? 'What is the reason?' : mode === 'adjust' ? 'Why is this correction needed?' : 'Note (optional)'}><input className="input" value={reason} onChange={e => setReason(e.target.value)} placeholder={mode === 'withdraw' ? 'e.g. Sunday offering' : ''} /></Field>}
      <Field label="What date?"><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <div className="flex justify-end gap-2 mt-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button disabled={busy} className="btn btn-primary">{busy ? 'Saving…' : 'Confirm'}</button></div>
    </form></Modal>
}

export function BoxFormModal({ boxId, onClose }: { boxId?: string; onClose: () => void }) {
  const s = useStore(); const ex = s.boxes.find(b => b.id === boxId)
  const [name, setName] = useState(ex?.name ?? ''); const [style, setStyle] = useState<ContainerStyle>(ex ? containerFor(ex) : 'jar'); const [touched, setTouched] = useState(!!ex); const [color, setColor] = useState(ex?.color ?? BOX_COLORS[0]); const [amount, setAmount] = useState(''); const [date, setDate] = useState(todayStr())
  const { err, busy, submit } = useSubmit()
  const presets = ['Tithe', 'Offering', 'Transport', 'Food', 'Savings', 'Clothing', 'Internet/Data', 'Rent', 'Personal Expenses']
  return <Modal open onClose={onClose} title={ex ? 'Edit box' : 'New money box'}>
    <form onSubmit={e => { e.preventDefault(); submit(async () => { ex ? await s.editBox(ex.id, { name, color, icon: style }) : await s.addBox({ name, color, icon: style, amount: amount ? parseAmount(amount) : 0, date }) }, onClose) }}>
      <Err msg={err} />
      <Field label="Name"><input autoFocus className="input" value={name} onChange={e => { setName(e.target.value); if (!touched) setStyle(containerFor({ name: e.target.value, icon: '' } as any)) }} placeholder="Custom name or pick below" /></Field>
      {!ex && <div className="flex flex-wrap gap-1.5 -mt-2 mb-4">{presets.filter(p => !s.boxes.some(b => b.name === p)).map(p => <button type="button" key={p} onClick={() => { setName(p); if (!touched) setStyle(containerFor({ name: p, icon: '' } as any)) }} className="text-xs px-2.5 py-1 rounded-full bg-white/6 hover:bg-white/12" style={{ background: 'rgba(255,255,255,.06)' }}>{p}</button>)}</div>}
      <Field label="Container"><div className="grid grid-cols-4 gap-2">{STYLES.map(x => <button type="button" key={x} aria-pressed={style === x} onClick={() => { setStyle(x); setTouched(true) }} className="rounded-xl py-2 text-xs font-semibold" style={{ background: style === x ? 'linear-gradient(135deg,#8B5CF6,#4F7CFF)' : 'rgba(255,255,255,.06)' }}>{STYLE_LABEL[x]}</button>)}</div></Field>
      <Field label="Colour"><div className="flex gap-2">{BOX_COLORS.map(c => <button type="button" aria-label={c} key={c} onClick={() => setColor(c)} className="w-8 h-8 rounded-full transition" style={{ background: c, outline: color === c ? '2px solid white' : 'none', outlineOffset: 2 }} />)}</div></Field>
      {!ex && <><Field label="Initial allocation (₦)" hint="Allocating is not spending."><input inputMode="decimal" className="input" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></Field>
        <Field label="Date"><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></Field></>}
      <div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button disabled={busy} className="btn btn-primary">{ex ? 'Save' : 'Create box'}</button></div>
    </form></Modal>
}
