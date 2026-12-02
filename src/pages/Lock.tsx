import { useState } from 'react'
import { motion } from 'framer-motion'
import { Lock as LockIcon } from 'lucide-react'
import { useStore } from '../store/store'
import * as DB from '../db/db'

export function LockScreen() {
  const s = useStore(); const [v, setV] = useState(''); const [err, setErr] = useState(''); const [fails, setFails] = useState(0); const [busy, setBusy] = useState(false)
  const isPin = s.settings.auth_type === 'pin'
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true)
    const { hash } = await DB.hashSecret(v, s.settings.auth_salt)
    if (hash === s.settings.auth_hash) { s.setUnlocked(true) }
    else { const n = fails + 1; setFails(n); setErr('Incorrect ' + (isPin ? 'PIN' : 'password')); setV(''); await new Promise(r => setTimeout(r, Math.min(8000, 400 * 2 ** n))) }
    setBusy(false)
  }
  return <div className="h-full grid place-items-center relative z-10"><motion.form onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass p-7 md:p-9 w-full max-w-[360px] mx-4 text-center">
    <div className="w-14 h-14 rounded-2xl mx-auto mb-5 grid place-items-center" style={{ background: 'linear-gradient(135deg,#8B5CF6,#4F7CFF)' }}><LockIcon /></div>
    <h1 className="font-display text-2xl font-semibold mb-1">Ledgerly</h1><p className="text-sm text-white/50 mb-6">Enter your {isPin ? 'PIN' : 'password'} to unlock</p>
    <input autoFocus type="password" inputMode={isPin ? 'numeric' : 'text'} aria-label={isPin ? 'PIN' : 'Password'} className="input text-center text-lg tracking-widest mb-3" value={v} onChange={e => { setV(e.target.value); setErr('') }} />
    {err && <div role="alert" className="text-sm text-red-300 mb-3">{err}</div>}
    <button className="btn btn-primary w-full justify-center" disabled={!v || busy}>{busy ? 'Checking…' : 'Unlock'}</button></motion.form></div>
}
