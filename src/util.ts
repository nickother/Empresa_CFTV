export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d) }
export const addMonths = (s: string, n: number) => {
  const d = new Date(s + 'T12:00'); const day = d.getDate()
  d.setDate(1); d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return iso(d)
}
export const dateBR = (s?: string) => (s ? s.split('-').reverse().join('/') : '')
export const money = (n: number) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export const uid = () => Math.random().toString(36).slice(2, 10)
export const whatsapp = (text: string) => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')

const cell = (v: unknown) => {
  let s = String(v ?? '')
  if (/^[=+\-@\t]/.test(s)) s = "'" + s // evita fórmula ao abrir no Excel
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function downloadCsv(name: string, head: string[], rows: unknown[][]) {
  const text = '\uFEFF' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = [], cur = '', quoted = false
  const t = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') quoted = false
      else cur += c
    } else if (c === '"') quoted = true
    else if (c === ';') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      row.push(cur); out.push(row); row = []; cur = ''
    } else cur += c
  }
  if (cur || row.length) { row.push(cur); out.push(row) }
  return out.filter(r => r.some(Boolean))
}
