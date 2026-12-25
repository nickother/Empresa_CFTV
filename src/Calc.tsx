import { useEffect, useState } from 'react'

/** Estimativas de planejamento: o consumo real depende da cena e do equipamento. */
const MBPS: Record<string, number> = { '2 MP (1080p)': 4, '4 MP': 6, '5 MP': 8, '8 MP (4K)': 12 }
const CODEC: Record<string, number> = { 'H.265': 0.6, 'H.264': 1 }
const f = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

const Out = ({ value, label }: { value: string; label: string }) => <div className="rounded-2xl bg-white p-5"><p className="text-[32px] leading-tight font-normal">{value}</p><p className="text-base text-n-500">{label}</p></div>

const RES: Record<number, string> = { 2: '2 MP (1080p)', 4: '4 MP', 8: '8 MP (4K)' }

export default function Calc({ cameras, mp, poeOn }: { cameras: number; mp: number; poeOn: boolean }) {
  const [v, setV] = useState({ cams: cameras, res: RES[mp], codec: 'H.265', hours: 24, days: 30, watts: 8 })
  // acompanha a sugestão de câmera; o técnico ainda pode ajustar os campos
  useEffect(() => { setV(s => ({ ...s, cams: cameras, res: RES[mp] })) }, [cameras, mp])
  const set = (k: keyof typeof v, x: string | number) => setV(s => ({ ...s, [k]: x }))
  const mbps = MBPS[v.res] * CODEC[v.codec] * v.cams
  const tb = ((mbps / 8) * 3600 * v.hours * v.days) / 1e6
  const poe = v.cams * v.watts * 1.25
  const disk = [1, 2, 4, 6, 8, 10, 12, 16, 18, 20].find(d => d >= tb)
  const number = (k: 'cams' | 'hours' | 'days' | 'watts', label: string, max: number) => (
    <label className="field">{label}<input className="input" type="number" min={0} max={max} value={v[k]} onChange={e => set(k, Math.min(max, Math.max(0, Number(e.target.value))))} /></label>
  )
  const list = (k: 'res' | 'codec', label: string, o: object) => (
    <label className="field">{label}<select className="input" value={v[k]} onChange={e => set(k, e.target.value)}>{Object.keys(o).map(x => <option key={x}>{x}</option>)}</select></label>
  )
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="grid content-start gap-4 rounded-2xl bg-white p-5 sm:grid-cols-2">
        {number('cams', 'Câmeras', 256)}{list('res', 'Resolução', MBPS)}{list('codec', 'Compressão', CODEC)}
        {number('hours', 'Horas gravando por dia', 24)}{number('days', 'Dias guardados', 365)}{poeOn && number('watts', 'Watts por câmera (PoE)', 90)}
      </div>
      <div className="grid content-start gap-4 sm:grid-cols-2" aria-live="polite">
        <Out value={`${f(tb)} TB`} label="Espaço necessário" />
        <Out value={disk ? `${disk} TB` : 'Mais de um HD'} label="HD comercial sugerido" />
        <Out value={`${f(mbps)} Mbps`} label="Banda de gravação" />
        {poeOn && <Out value={`${f(poe)} W`} label="Potência do switch PoE, com 25% de folga" />}
        <p className="text-n-600 sm:col-span-2">Estimativa de planejamento. Confira a taxa de bits na ficha técnica da câmera.</p>
      </div>
    </div>
  )
}
