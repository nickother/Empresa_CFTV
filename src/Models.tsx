import { useState } from 'react'
import { LINHAS, buscar, ficha, url, type Camera } from './catalog'

export function Card({ c, on, onUse, children }: { c: Camera; on: boolean; onUse: () => void; children?: React.ReactNode }) {
  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-lg p-3 ${on ? 'bg-brand-50' : 'bg-n-50'}`}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-base">Intelbras {c.m}</p>
        <p className="text-n-600">{c.d}</p>
        <p className="text-n-600">{ficha(c)}</p>
        {children}
      </div>
      <a className="tap inline-flex min-h-11 items-center text-brand-700 underline" href={url(c)} target="_blank" rel="noreferrer">Ficha oficial</a>
      <button type="button" className="btn" aria-pressed={on} onClick={onUse}>{on ? 'Escolhida' : 'Usar esta'}</button>
    </li>
  )
}

/** Toda a linha Intelbras, com busca. */
export default function Line({ chosen, onUse }: { chosen?: string; onUse: (c: Camera) => void }) {
  const [texto, setTexto] = useState('')
  const [linha, setLinha] = useState('')
  const [limite, setLimite] = useState(10)
  const lista = buscar(texto, linha)
  return (
    <details className="rounded-2xl bg-white p-5">
      <summary className="tap flex min-h-11 items-center text-base">Linha completa Intelbras</summary>
      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_180px]">
        <label className="field">Buscar modelo<input className="input" type="search" value={texto} placeholder="Ex.: 3430, full color, IP67" onChange={e => { setTexto(e.target.value); setLimite(10) }} /></label>
        <label className="field">Linha
          <select className="input" value={linha} onChange={e => { setLinha(e.target.value); setLimite(10) }}>
            <option value="">Todas</option>{Object.entries(LINHAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <p className="my-3 text-n-600" data-testid="total-linha">{lista.length} câmeras</p>
      <ul className="grid gap-2">{lista.slice(0, limite).map(c => <Card key={c.u} c={c} on={chosen === c.m} onUse={() => onUse(c)} />)}</ul>
      {lista.length > limite && <button type="button" className="btn mt-3" onClick={() => setLimite(limite + 20)}>Mostrar mais</button>}
    </details>
  )
}
