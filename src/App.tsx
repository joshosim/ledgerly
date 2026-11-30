import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutDashboard, Boxes as BoxesIcon, Wallet, Receipt, Flame, BarChart3, Settings as Cog, Lock } from 'lucide-react'
import { useStore } from './store/store'
import { Dashboard } from './pages/Dashboard'
import { Boxes } from './pages/Boxes'
import { Income, Expenses } from './pages/Money'
import { Habits } from './pages/Habits'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { LockScreen } from './pages/Lock'

const NAV = [['overview', 'Overview', LayoutDashboard], ['boxes', 'Money boxes', BoxesIcon], ['income', 'Income', Wallet], ['expenses', 'Expenses', Receipt], ['habits', 'Habits', Flame], ['reports', 'Reports', BarChart3], ['settings', 'Settings', Cog]] as const

export function App() {
  const s = useStore(); const [page, setPage] = useState('overview')
  useEffect(() => { s.init() }, [])
  // Roll over at midnight so yesterday's habit cells lock automatically.
  useEffect(() => { const t = setInterval(s.refreshToday, 30_000); const v = () => s.refreshToday(); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) } }, [])
  if (!s.ready) return <div className="h-full grid place-items-center text-white/40 relative z-10">Opening your vault…</div>
  if (s.error) return <div className="h-full grid place-items-center relative z-10"><div className="glass p-8 max-w-md"><b>Could not open the database.</b><p className="text-white/60 text-sm mt-2">{s.error}</p></div></div>
  if (!s.unlocked) return <LockScreen />
  const P: Record<string, JSX.Element> = { overview: <Dashboard go={setPage} />, boxes: <Boxes />, income: <Income />, expenses: <Expenses />, habits: <Habits />, reports: <Reports />, settings: <Settings /> }
  return <div className="h-full flex relative z-10">
    <aside className="w-[232px] shrink-0 p-4 flex flex-col border-r border-white/5" style={{ background: 'rgba(8,8,14,.7)', backdropFilter: 'blur(20px)' }}>
      <div className="flex items-center gap-2.5 px-2 py-3 mb-4"><div className="w-8 h-8 rounded-xl" style={{ background: 'linear-gradient(135deg,#8B5CF6,#4F7CFF)', boxShadow: '0 6px 20px -4px #8B5CF6' }} /><span className="font-display font-semibold text-lg tracking-tight">Ledgerly</span></div>
      <nav className="space-y-1 flex-1" aria-label="Main">{NAV.map(([id, label, Icon]) => <button key={id} onClick={() => setPage(id)} aria-current={page === id ? 'page' : undefined} className="relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition text-left" style={{ color: page === id ? '#fff' : '#9a9ab2' }}>
        {page === id && <motion.div layoutId="nav" className="absolute inset-0 rounded-xl" style={{ background: 'linear-gradient(135deg,rgba(139,92,246,.28),rgba(79,124,255,.16))', border: '1px solid rgba(139,92,246,.3)' }} />}<Icon size={18} className="relative" /><span className="relative">{label}</span></button>)}</nav>
      {s.settings.auth_hash && <button className="btn btn-ghost justify-center" onClick={() => s.setUnlocked(false)}><Lock size={15} />Lock</button>}
    </aside>
    <main className="flex-1 overflow-auto"><div className="max-w-[1180px] mx-auto p-8"><AnimatePresence mode="wait"><motion.div key={page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .22 }}>{P[page]}</motion.div></AnimatePresence></div></main>
  </div>
}
