import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutDashboard, Boxes as BoxesIcon, Wallet, Receipt, Flame, BarChart3, Settings as Cog, Lock, Menu } from 'lucide-react'
import { useStore } from './store/store'
import { Dashboard } from './pages/Dashboard'
import { Boxes } from './pages/Boxes'
import { Income, Expenses } from './pages/Money'
import { Habits } from './pages/Habits'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { LockScreen } from './pages/Lock'
import { Modal } from './components/ui'
import { startReminders, applyCloseToTray, mode } from './lib/notify'

const TABS = ['overview', 'boxes', 'expenses', 'habits'] as const
const NAV = [['overview', 'Overview', LayoutDashboard], ['boxes', 'Money boxes', BoxesIcon], ['income', 'Income', Wallet], ['expenses', 'Expenses', Receipt], ['habits', 'Habits', Flame], ['reports', 'Reports', BarChart3], ['settings', 'Settings', Cog]] as const

export function App() {
  const s = useStore(); const [page, setPage] = useState('overview'); const [more, setMore] = useState(false)
  useEffect(() => { s.init() }, [])
  useEffect(() => { if (s.ready && !s.error) { startReminders(useStore); if (mode() === 'desktop') applyCloseToTray(useStore.getState().settings.close_to_tray !== '0') } }, [s.ready, s.error])
  // Roll over at midnight so yesterday's habit cells lock automatically.
  useEffect(() => { const t = setInterval(s.refreshToday, 30_000); const v = () => s.refreshToday(); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) } }, [])
  if (!s.ready) return <div className="h-full grid place-items-center text-white/40 relative z-10">Opening your vault…</div>
  if (s.error) return <div className="h-full grid place-items-center relative z-10"><div className="glass p-8 max-w-md"><b>Could not open the database.</b><p className="text-white/60 text-sm mt-2">{s.error}</p></div></div>
  if (!s.unlocked) return <LockScreen />
  const P: Record<string, JSX.Element> = { overview: <Dashboard go={setPage} />, boxes: <Boxes />, income: <Income />, expenses: <Expenses />, habits: <Habits />, reports: <Reports />, settings: <Settings /> }
  return <div className="h-full flex relative z-10">
    <aside className="hidden md:flex w-[232px] shrink-0 p-4 flex-col border-r border-white/5" style={{ background: 'rgba(8,8,14,.7)', backdropFilter: 'blur(20px)' }}>
      <div className="flex items-center gap-2.5 px-2 py-3 mb-4"><div className="w-8 h-8 rounded-xl" style={{ background: 'linear-gradient(135deg,#8B5CF6,#4F7CFF)', boxShadow: '0 6px 20px -4px #8B5CF6' }} /><span className="font-display font-semibold text-lg tracking-tight">Ledgerly</span></div>
      <nav className="space-y-1 flex-1" aria-label="Main">{NAV.map(([id, label, Icon]) => <button key={id} onClick={() => setPage(id)} aria-current={page === id ? 'page' : undefined} className="relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition text-left" style={{ color: page === id ? '#fff' : '#9a9ab2' }}>
        {page === id && <motion.div layoutId="nav" className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(135deg,rgba(139,92,246,.28),rgba(79,124,255,.16))', border: '1px solid rgba(139,92,246,.3)' }} />}<Icon size={18} className="relative" /><span className="relative">{label}</span></button>)}</nav>
      {s.settings.auth_hash && <button className="btn btn-ghost justify-center" onClick={() => s.setUnlocked(false)}><Lock size={15} />Lock</button>}
    </aside>
    <main className="flex-1 overflow-auto"><div className="max-w-[1180px] mx-auto p-4 pt-5 md:p-8 pb-28 md:pb-8"><AnimatePresence mode="wait"><motion.div key={page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .22 }}>{P[page]}</motion.div></AnimatePresence></div></main>
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-40 flex border-t border-white/10 safe-b" style={{ background: 'rgba(8,8,14,.88)', backdropFilter: 'blur(20px)' }}>
      {TABS.map(id => { const [, label, Icon] = NAV.find(n => n[0] === id)!; const on = page === id
        return <button key={id} onClick={() => setPage(id)} aria-current={on ? 'page' : undefined} className="flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-medium" style={{ color: on ? '#fff' : '#8d8da6' }}>
          <span className="px-4 py-1 rounded-full transition" style={{ background: on ? 'linear-gradient(135deg,rgba(139,92,246,.4),rgba(79,124,255,.25))' : 'transparent' }}><Icon size={20} /></span>{id === 'boxes' ? 'Boxes' : label}</button> })}
      <button onClick={() => setMore(true)} className="flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-medium" style={{ color: ['income', 'reports', 'settings'].includes(page) ? '#fff' : '#8d8da6' }}>
        <span className="px-4 py-1"><Menu size={20} /></span>More</button>
    </nav>
    <Modal open={more} onClose={() => setMore(false)} title="More">
      <div className="space-y-1">{(['income', 'reports', 'settings'] as const).map(id => { const [, label, Icon] = NAV.find(n => n[0] === id)!
        return <button key={id} onClick={() => { setPage(id); setMore(false) }} className="w-full flex items-center gap-3 px-3 py-3.5 rounded-xl text-left hover:bg-white/5"><Icon size={18} className="text-violet-300" />{label}</button> })}
        {s.settings.auth_hash && <button onClick={() => { setMore(false); s.setUnlocked(false) }} className="w-full flex items-center gap-3 px-3 py-3.5 rounded-xl text-left hover:bg-white/5"><Lock size={18} className="text-violet-300" />Lock app</button>}</div>
    </Modal>
  </div>
}