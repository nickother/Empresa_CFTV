import { useState, type FormEvent } from 'react'
import { IconPhotoPlus, IconPrinter, IconTrash } from '@tabler/icons-react'
import { CHECKLIST, GARANTIA_DIAS, type ModuleDef, type Row } from './data'
import { price } from './pricing'
import { dateBR, money, uid } from './util'
import { Modal } from './ui'

function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 640 / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.6))
    }
    img.onerror = () => reject(new Error('imagem inválida'))
    img.src = URL.createObjectURL(file)
  })
}

export function RecordForm({ def, row, preset, onSave, onClose }: { def: ModuleDef; row?: Row; preset?: Record<string, unknown>; onSave: (r: Row) => void; onClose: () => void }) {
  const [v, setV] = useState<Row>(() => (row ? { ...row } : { id: uid(), ...Object.fromEntries(def.fields.map(f => [f.key, f.init?.() ?? ''])), ...preset }))
  const [error, setError] = useState('')
  const set = (k: string, value: unknown) => setV(s => ({ ...s, [k]: value }))
  const quote = def.id === 'orcamentos' ? price(v) : null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const missing = def.fields.filter(f => f.required && String(v[f.key] ?? '').trim() === '')
    const negative = def.fields.filter(f => f.type === 'number' && Number(v[f.key]) < 0)
    if (missing.length) return setError(`Preencha: ${missing.map(f => f.label).join(', ')}.`)
    if (negative.length) return setError(`Use valores a partir de zero em: ${negative.map(f => f.label).join(', ')}.`)
    onSave(v)
  }
  return (
    <Modal wide title={`${row ? 'Editar' : 'Adicionar'} ${def.singular}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {def.fields.map(f => (
            <label key={f.key} className="field">{f.label}{f.required ? ' *' : ''}
              {f.type === 'select'
                ? <select className="input" value={v[f.key]} onChange={e => set(f.key, e.target.value)}>{f.options!.map(o => <option key={o}>{o}</option>)}</select>
                : <input className="input" type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined} step={f.type === 'number' ? 'any' : undefined} value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />}
            </label>
          ))}
        </div>
        {quote && (
          <div className="mt-4 rounded-lg bg-brand-50 p-4" aria-live="polite">
            <p>Custo real: {money(quote.cost)} (mão de obra {money(quote.hours)}, deslocamento {money(quote.travel)})</p>
            <p>Preço mínimo, sem lucro: {money(quote.min)}</p>
            <p>Preço sugerido com a margem: {money(quote.suggested)}</p>
            {quote.total > 0 && <p className={quote.total < quote.min ? 'text-bad' : 'text-ok'}>{quote.total < quote.min ? '⚠ Abaixo do mínimo: este serviço dá prejuízo.' : `✓ Margem real de ${Math.round(quote.realMargin * 100)}%.`}</p>}
            <button type="button" className="btn mt-2" onClick={() => set('valor', Math.ceil(quote.suggested))}>Usar preço sugerido</button>
          </div>
        )}
        {def.id === 'ordens' && (
          <>
            <fieldset className="mt-4"><legend className="mb-1">Checklist de entrega</legend>
              {CHECKLIST.map((item, i) => (
                <label key={item} className="tap flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!v.check?.[i]} onChange={e => set('check', CHECKLIST.map((_, k) => (k === i ? e.target.checked : !!v.check?.[k])))} />{item}</label>
              ))}
            </fieldset>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(v.fotos ?? []).map((src: string, i: number) => (
                <span key={i} className="relative"><img src={src} alt={`Foto ${i + 1} da instalação`} className="size-20 rounded-lg object-cover" />
                  <button type="button" aria-label={`Remover foto ${i + 1}`} className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full border border-n-200 bg-white" onClick={() => set('fotos', v.fotos.filter((_: string, k: number) => k !== i))}><IconTrash size={14} /></button></span>
              ))}
              <label className="btn tap focus-within:outline-2"><IconPhotoPlus size={20} />Anexar fotos
                <input className="sr-only" type="file" accept="image/*" multiple onChange={async e => {
                  const files = Array.from(e.target.files ?? []); e.target.value = ''
                  try { const added = await Promise.all(files.map(shrink)); set('fotos', [...(v.fotos ?? []), ...added].slice(0, 6)) }
                  catch { setError('Não foi possível ler a imagem.') }
                }} /></label>
              <span className="text-n-500">até 6</span>
            </div>
          </>
        )}
        {error && <p role="alert" className="mt-4 text-bad">⚠ {error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}

const Line = ({ label, value }: { label: string; value: string }) => <p className="flex justify-between gap-4 border-b border-n-200 py-2"><span className="text-n-600">{label}</span><span className="text-right">{value}</span></p>

/** Proposta comercial e termo de garantia, prontos para imprimir ou salvar em PDF. */
export function Document({ kind, row, onClose }: { kind: 'proposta' | 'garantia'; row: Row; onClose: () => void }) {
  const p = price(row)
  return (
    <Modal wide title={kind === 'proposta' ? 'Proposta comercial' : 'Termo de garantia'} onClose={onClose}>
      <Line label="Cliente" value={row.cliente} />
      {kind === 'proposta' ? (
        <>
          <Line label="Serviço" value={row.servico} /><Line label="Data" value={dateBR(row.data)} />
          <Line label="Equipamentos" value={money(Number(row.equipVenda))} />
          <Line label="Projeto, instalação, configuração e deslocamento" value={money(p.service)} />
          <Line label="Total" value={money(p.total)} />
          <h3 className="mt-4 mb-1 text-base">O que está incluído na mão de obra</h3>
          <ul className="list-disc pl-5"><li>{row.horasInstalacao} h de instalação e {row.horasConfig} h de configuração</li><li>Acesso remoto configurado e testado no celular</li><li>Garantia de {GARANTIA_DIAS} dias sobre o serviço</li><li>Entrega com checklist e fotos</li></ul>
          <p className="mt-4 text-n-600">Proposta válida por 15 dias. Pagamento: 50% na aprovação e 50% na entrega.</p>
        </>
      ) : (
        <>
          <Line label="Ordem de serviço" value={String(row.numero ?? '')} /><Line label="Endereço" value={row.endereco} /><Line label="Data" value={dateBR(row.data)} /><Line label="Técnico" value={row.tecnico} />
          <h3 className="mt-4 mb-1 text-base">Itens conferidos na entrega</h3>
          <ul>{CHECKLIST.map((item, i) => <li key={item}>{row.check?.[i] ? '☑' : '☐'} {item}</li>)}</ul>
          <h3 className="mt-4 mb-1 text-base">Cobertura</h3>
          <p>{GARANTIA_DIAS} dias para defeitos da instalação feita.</p>
          <p className="mt-2">Não são cobertos, e geram visita cobrada: troca de senha do Wi-Fi, troca de operadora de internet, aplicativo desconfigurado, queima por oscilação elétrica e alterações feitas por terceiros.</p>
          {!!row.fotos?.length && <div className="mt-4 flex flex-wrap gap-2">{row.fotos.map((s: string, i: number) => <img key={i} src={s} alt={`Foto ${i + 1}`} className="size-28 rounded-lg object-cover" />)}</div>}
          <div className="mt-12 grid grid-cols-2 gap-8 text-center text-n-600"><p className="border-t border-n-400 pt-1">Técnico</p><p className="border-t border-n-400 pt-1">Cliente</p></div>
        </>
      )}
      <p className="mt-4 text-xs text-n-500">Modelo de demonstração. Revise os termos com um advogado antes de usar.</p>
      <div className="no-print mt-4 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => window.print()}><IconPrinter size={20} />Imprimir ou salvar PDF</button></div>
    </Modal>
  )
}
