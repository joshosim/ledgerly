export const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
export const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
export const shiftMonth = (m: string, n: number) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
export const prefersReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const BOX_COLORS = ['#8B5CF6', '#4F7CFF', '#22D3EE', '#34D399', '#F59E0B', '#F472B6', '#F87171', '#A3A3FF']
export const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Rent', 'Internet/Data', 'Clothing', 'Tithe', 'Offering', 'Personal', 'Health', 'Other']
export const INCOME_SOURCES = ['Salary', 'Freelance', 'Business', 'Gift', 'Other']
export const downloadBlob = (name: string, data: BlobPart, type: string) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
