import { useState } from 'react'
import Calc from './Calc'
import Purpose from './Purpose'
import Line, { Card } from './Models'
import { CAMERAS, indicar, problemas, type Camera } from './catalog'
import { merge } from './interpret'
import { IconAlertTriangle, IconBrandWhatsapp, IconCheck, IconFileInvoice } from '@tabler/icons-react'
import { FINALIDADES, INFRAS, INITIAL, LOCAIS, NIVEIS, NOITES, OBJETIVOS, USOS, aplicarFinalidade, suggest, type Answers } from './advisor'
import { whatsapp } from './util'

const CUSTOS = 'obracerta-custos'
const loadCosts = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(CUSTOS) ?? '{}') ?? {} } catch { return {} } }

export default function Advisor({ onQuote }: { onQuote: (quote: Record<string, unknown>) => void }) {
  const [a, setA] = useState<Answers>(INITIAL)
  const [costs, setCosts] = useState(loadCosts)
  const [texto, setTexto] = useState('')
  const [picked, setPicked] = useState({ para: '', modelo: '' })
  const s = suggest(a)
  const { atendem, ressalva } = indicar(a, s)
  const caso = JSON.stringify(a)
  // a escolha do técnico vale enquanto o caso não muda
  const camera: Camera | undefined = (picked.para === caso ? CAMERAS.find(c => c.m === picked.modelo) : undefined) ?? atendem[0] ?? ressalva[0]
  const ressalvas = camera ? problemas(camera, a, s) : []
  const custoUnitario = camera ? costs[camera.m] ?? '' : ''
  const nome = camera ? `Intelbras ${camera.m}` : s.nome
  const use = (c: Camera) => setPicked({ para: caso, modelo: c.m })
  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA(x => ({ ...x, [k]: v }))
  const saveCost = (valor: string) => camera && setCosts(x => {
    const next = { ...x, [camera.m]: valor }
    try { localStorage.setItem(CUSTOS, JSON.stringify(next)) } catch { /* sem armazenamento: fica só na tela */ }
    return next
  })

  const list = <K extends 'uso' | 'local' | 'objetivo' | 'noite' | 'infra' | 'nivel'>(k: K, label: string, options: readonly string[]) => (
    <label className="field">{label}
      <select className="input" value={a[k]} onChange={e => set(k, e.target.value as Answers[K])}>{options.map(o => <option key={o}>{o}</option>)}</select>
    </label>
  )
  const number = (k: 'distancia' | 'quantidade', label: string, max: number) => (
    <label className="field">{label}<input className="input" type="number" min={1} max={max} value={a[k] || ''} onChange={e => set(k, Math.min(max, Math.max(0, Number(e.target.value))))} /></label>
  )

  const quantidade = Math.max(1, a.quantidade)
  const quote = () => {
    const custo = (Number(custoUnitario) || 0) * quantidade
    onQuote({
      servico: `${quantidade} × ${nome} (${a.finalidade.toLowerCase()})`,
      equipCusto: custo, equipVenda: Math.round(custo * 1.2), horasInstalacao: quantidade * (a.infra === 'Cabo de rede novo (IP com PoE)' ? 1.5 : 1),
    })
  }
  const share = () => whatsapp([
    `Sugestão de câmera para ${a.uso.toLowerCase()}:`,
    `${quantidade} × ${nome} (${s.tecnologia})`,
    `Finalidade: ${a.finalidade.toLowerCase()}, a ${a.distancia} m.`,
    ...s.requisitos.map(r => `• ${r}`),
  ].join('\n'))

  return (
    <>
    <Purpose text={texto} onText={setTexto} onResult={r => setA(x => merge(x, r.answers))} />
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <form className="grid gap-4 rounded-2xl bg-white p-5" onSubmit={e => e.preventDefault()}>
        <h2 className="text-base">Sobre o cliente e o local</h2>
        <label className="field">Para que é a utilização
          <select className="input" value={a.finalidade} onChange={e => setA(x => aplicarFinalidade(x, e.target.value as Answers['finalidade']))}>{Object.keys(FINALIDADES).map(o => <option key={o}>{o}</option>)}</select>
        </label>
        {list('uso', 'Para quem é', USOS)}
        {list('local', 'Onde a câmera fica', LOCAIS)}
        {list('objetivo', 'O que precisa enxergar', Object.keys(OBJETIVOS))}
        <div className="grid grid-cols-2 gap-4">{number('distancia', 'Distância (m)', 200)}{number('quantidade', 'Quantidade', 256)}</div>
        {list('noite', 'Como é à noite', NOITES)}
        {list('infra', 'Infraestrutura', INFRAS)}
        {list('nivel', 'Nível de investimento', NIVEIS)}
        <label className="tap flex min-h-11 items-center gap-2"><input type="checkbox" checked={a.alertas} onChange={e => set('alertas', e.target.checked)} />Alerta de pessoa ou veículo</label>
        <label className="tap flex min-h-11 items-center gap-2"><input type="checkbox" checked={a.audio} onChange={e => set('audio', e.target.checked)} />Gravar áudio</label>
      </form>

      <section aria-live="polite" className="grid gap-4">
        <div className="card-on rounded-2xl p-5">
          <p className="text-xs">Câmera Intelbras sugerida</p>
          <p className="text-2xl" data-testid="modelo">{camera ? nome : 'Nenhum modelo da linha atende a este caso'}</p>
          <p className="text-base">Precisa de: <span data-testid="sugestao">{s.nome}</span> · {s.tecnologia}</p>
          <p className={`mt-3 inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-xs ${camera && !ressalvas.length ? 'text-ok' : 'text-bad'}`}>
            {camera && !ressalvas.length ? <><IconCheck size={16} />Atende ao caso</> : <><IconAlertTriangle size={16} />{camera ? 'Atende com ressalva' : 'Ajuste o caso'}</>}
          </p>
          {ressalvas.length > 0 && <ul className="mt-2 list-disc pl-5" data-testid="ressalvas">{ressalvas.map(r => <li key={r.texto}>{r.texto}</li>)}</ul>}
        </div>

        {camera && (
          <div className="rounded-2xl bg-white p-5">
            <h3 className="mb-2 text-base">{atendem.length ? `Opções que atendem (${atendem.length})` : 'Mais próximas, com ressalva'}</h3>
            <ul className="grid gap-2">
              {(atendem.length ? atendem : ressalva).slice(0, 4).map(c => <Card key={c.u} c={c} on={c.m === camera.m} onUse={() => use(c)} />)}
            </ul>
          </div>
        )}

        {[['Por que esta', s.motivos], ['Exigir na ficha técnica', s.requisitos], ['Atenção', s.avisos]].map(([title, items]) => (items as string[]).length > 0 && (
          <div key={title as string} className="rounded-2xl bg-white p-5">
            <h3 className="mb-2 text-base">{title as string}</h3>
            <ul className="list-disc space-y-1 pl-5">{(items as string[]).map(x => <li key={x}>{x}</li>)}</ul>
          </div>
        ))}

        <Line chosen={camera?.m} onUse={use} />

        <div className="rounded-2xl bg-white p-5">
          <h3 className="text-base">Seu preço</h3>
          <p className="mb-3 text-n-500">O custo fica salvo neste navegador para o modelo {camera?.m}.</p>
          <label className="field max-w-xs">Custo por unidade (R$)<input className="input" type="number" min={0} step="any" disabled={!camera} value={custoUnitario} onChange={e => saveCost(e.target.value)} /></label>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={share}><IconBrandWhatsapp size={20} />Enviar ao cliente</button>
            <button type="button" className="btn btn-primary" onClick={quote}><IconFileInvoice size={20} />Criar orçamento</button>
          </div>
        </div>
        <p className="text-n-600">Modelos e especificações extraídos das páginas e fichas oficiais da Intelbras em dezembro de 2026, sem preço nem estoque. Alcances estimados pela norma IEC 62676-4. Confirme na ficha e no local.</p>
      </section>
    </div>
    <h2 className="mt-10 mb-4 text-2xl">HD, banda e energia</h2>
    <Calc cameras={quantidade} mp={s.mp} poeOn={s.tecnologia === 'IP com PoE'} />
    </>
  )
}
