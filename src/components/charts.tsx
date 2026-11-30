import { motion } from 'framer-motion'
import { formatNaira } from '../domain/ledger'

export function BarChart({ data, height = 160 }: { data: { label: string; value: number; color?: string }[]; height?: number }) {
  const max = Math.max(...data.map(d => d.value), 1)
  return <div className="flex items-end gap-2" style={{ height }} role="img" aria-label="Bar chart">
    {data.map((d, i) => <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group">
      <span className="text-[10px] text-white/0 group-hover:text-white/70 num transition">{formatNaira(d.value)}</span>
      <motion.div className="w-full rounded-t-lg min-h-[2px]" style={{ background: `linear-gradient(180deg,${d.color ?? '#8B5CF6'},${d.color ?? '#8B5CF6'}33)` }}
        initial={{ height: 0 }} animate={{ height: `${(d.value / max) * 78}%` }} transition={{ duration: .8, delay: i * .03, ease: [.22, 1, .36, 1] }} />
      <span className="text-[10px] text-white/40 truncate max-w-full">{d.label}</span></div>)}</div>
}

export function Donut({ data, size = 170 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0); const r = 62, c = 2 * Math.PI * r; let acc = 0
  return <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label="Spending breakdown">
    <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="16" />
    {total > 0 && data.map((d, i) => { const len = (d.value / total) * c; const off = -acc; acc += len
      return <motion.circle key={i} cx="80" cy="80" r={r} fill="none" stroke={d.color} strokeWidth="16" strokeLinecap="butt" transform="rotate(-90 80 80)"
        strokeDashoffset={off} initial={{ strokeDasharray: `0 ${c}` }} animate={{ strokeDasharray: `${Math.max(0, len - 2)} ${c}` }} transition={{ duration: .9, delay: i * .08 }} /> })}
    <text x="80" y="76" textAnchor="middle" fill="#8B8BA3" fontSize="8" letterSpacing="1.5">SPENT</text>
    <text x="80" y="94" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">{formatNaira(total)}</text></svg>
}
