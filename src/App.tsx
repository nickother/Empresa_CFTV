import { useEffect, useState } from 'react'
import { IconBell, IconCalculator, IconChevronsLeft, IconChevronsRight, IconDeviceCctv, IconHelp, IconMenu2 } from '@tabler/icons-react'
import { CHECKLIST, MODULES, TECNICOS, coverage, seed, type ModuleDef, type ModuleId, type Row } from './data'
import { addDays, dateBR, downloadCsv, money, parseCsv, today, uid, whatsapp } from './util'
import ListPage, { type ListProps } from './ListPage'
import Advisor from './Advisor'
import { Document, RecordForm } from './forms'
import { MenuItem, Modal, Popover } from './ui'

type Data = Record<ModuleId, Row[]>
type View = ModuleId | 'calculadora'
const KEY = 'obracerta-v1'

function load(): Data | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return seed()
    const d = JSON.parse(raw)
    return MODULES.every(m => Array.isArray(d[m.id])) ? d : null
  } catch (e) {
    return e instanceof SyntaxError ? null : seed() // sem acesso ao armazenamento: roda só em memória
  }
}

const viewFromHash = (): View => {
  const h = location.hash.slice(1)
  return h === 'calculadora' || MODULES.some(m => m.id === h) ? (h as View) : 'orcamentos'
}

export default function App() {
  const [data, setData] = useState<Data | null>(load)
  const [view, setView] = useState<View>(viewFromHash)
  const [cards, setCards] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [mini, setMini] = useState(false)
  const [form, setForm] = useState<{ row?: Row; preset?: Record<string, unknown> } | null>(null)
  const [doc, setDoc] = useState<{ kind: 'proposta' | 'garantia'; row: Row } | null>(null)
  const [confirm, setConfirm] = useState<string[] | null>(null)
  const [help, setHelp] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const def = MODULES.find(m => m.id === view)

  const notify = (text: string, undo?: () => void) => setToast({ text, undo })
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t) }, [toast])
  useEffect(() => { if (!loading) return; const t = setTimeout(() => setLoading(false), 350); return () => clearTimeout(t) }, [loading])
  useEffect(() => {
    if (!data) return
    try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { notify('Não deu para salvar no navegador. Remova fotos e tente de novo.') }
  }, [data])
  useEffect(() => {
    const on = () => { setView(viewFromHash()); setLoading(true); setDrawer(false) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = (v: View, card = 0) => { setCards(c => ({ ...c, [v]: card })); setDrawer(false); if (v !== view) location.hash = v }
  const patch = (id: ModuleId, f: (rows: Row[]) => Row[]) => setData(d => d && { ...d, [id]: f(d[id]) })
  const save = (id: ModuleId, row: Row) => patch(id, rows => (rows.some(r => r.id === row.id) ? rows.map(r => (r.id === row.id ? row : r)) : [row, ...rows]))
  const nextNumber = () => Math.max(1039, ...(data?.ordens.map(o => Number(o.numero) || 0) ?? [])) + 1

  function approve(q: Row) {
    const number = nextNumber()
    const half = Math.round(Number(q.valor) * 50) / 100
    const bill = (parcela: string, offset: number, valor: number) => ({ id: uid(), cliente: q.cliente, referencia: `OS ${number}`, parcela, vencimento: addDays(today(), offset), valor, pago: 'Não' })
    setData(d => d && {
      ...d,
      orcamentos: d.orcamentos.map(r => (r.id === q.id ? { ...r, situacao: 'Aprovado', convertido: true } : r)),
      ordens: [{ id: uid(), numero: number, cliente: q.cliente, endereco: 'A confirmar', data: addDays(today(), 7), tecnico: TECNICOS[0], situacao: 'Agendada', check: CHECKLIST.map(() => false), fotos: [] }, ...d.ordens],
      recebimentos: [bill('1/2', 0, half), bill('2/2', 15, Number(q.valor) - half), ...d.recebimentos],
    })
    notify(`Aprovado. Criei a OS ${number} e duas parcelas.`)
  }

  function action(m: ModuleDef, r?: Row) {
    if (!r) return notify(`Selecione um registro para usar "${m.action.label}".`)
    if (m.id === 'orcamentos') setDoc({ kind: 'proposta', row: r })
    if (m.id === 'ordens') setDoc({ kind: 'garantia', row: r })
    if (m.id === 'chamados') whatsapp(coverage(r) === 'Garantia'
      ? `Olá, ${r.cliente}! Recebemos seu chamado (${r.motivo}). Está dentro da garantia e vamos agendar a visita sem custo.`
      : `Olá, ${r.cliente}! Recebemos seu chamado (${r.motivo}). Esse caso não entra na garantia: a visita custa ${money(Number(r.taxa))}. Posso agendar?`)
    if (m.id === 'recebimentos') r.pago === 'Sim' ? notify('Essa parcela já está paga.') : whatsapp(`Olá, ${r.cliente}! Passando para lembrar da parcela ${r.parcela} (${r.referencia}), de ${money(Number(r.valor))}, com vencimento em ${dateBR(r.vencimento)}. Qualquer dúvida, é só chamar.`)
    if (m.id === 'manutencoes') {
      const before = r
      save(m.id, { ...r, ultima: today(), hd: 'Gravando' })
      notify(`Visita de ${r.cliente} registrada com HD gravando.`, () => save(m.id, before))
    }
  }

  const extras = (id: ModuleId): ListProps['extra'] =>
    id === 'orcamentos' ? [{ label: 'Aprovar e gerar OS', run: approve, show: r => !r.convertido && r.situacao !== 'Recusado' }]
    : id === 'recebimentos' ? [{ label: 'Dar baixa', run: r => { save(id, { ...r, pago: 'Sim' }); notify('Pagamento registrado.', () => save(id, r)) }, show: r => r.pago !== 'Sim' }]
    : id === 'chamados' ? [{ label: 'Marcar como resolvido', run: r => { save(id, { ...r, resolvido: 'Sim' }); notify('Chamado resolvido.', () => save(id, r)) }, show: r => r.resolvido !== 'Sim' }]
    : []

  const exportRows = (m: ModuleDef, rows: Row[]) => {
    downloadCsv(`${m.id}.csv`, m.fields.map(f => f.label), rows.map(r => m.fields.map(f => r[f.key])))
    notify(`${rows.length} registro(s) exportado(s).`)
  }

  async function importRows(m: ModuleDef, file: File) {
    const [head, ...lines] = parseCsv(await file.text())
    const map = m.fields.map(f => head?.indexOf(f.label) ?? -1)
    if (m.fields.some((f, i) => f.required && map[i] < 0)) return notify('Arquivo não reconhecido. Exporte um CSV desta tela para ver o formato.')
    const good: Row[] = []
    for (const line of lines) {
      const row: Row = { id: uid() }
      let ok = true
      m.fields.forEach((f, i) => {
        let v: string = map[i] < 0 ? '' : (line[map[i]] ?? '').trim()
        if (!v) { if (f.required) ok = false; v = String(f.init?.() ?? '') }
        if (f.type === 'number') { const x = Number(v.replace(',', '.')); if (!(x >= 0)) ok = false; row[f.key] = x }
        else { if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) ok = false; if (f.options && !f.options.includes(v)) ok = false; row[f.key] = v }
      })
      if (m.id === 'ordens') Object.assign(row, { numero: nextNumber() + good.length, check: [], fotos: [] })
      if (ok) good.push(row)
    }
    patch(m.id, rows => [...good, ...rows])
    notify(`${good.length} importado(s), ${lines.length - good.length} ignorado(s) por erro.`)
  }

  function remove(ids: string[]) {
    if (!def || !data) return
    const id = def.id
    const removed = data[id].map((row, index) => ({ row, index })).filter(x => ids.includes(x.row.id))
    patch(id, rows => rows.filter(r => !ids.includes(r.id)))
    setConfirm(null)
    notify(`${removed.length} registro(s) excluído(s).`, () => patch(id, rows => { const out = [...rows]; removed.forEach(x => out.splice(x.index, 0, x.row)); return out }))
  }

  const alerts = !data ? [] : ([['ordens', 4, 'ordens atrasadas'], ['chamados', 2, 'chamados parados'], ['manutencoes', 3, 'manutenções vencidas'], ['manutencoes', 4, 'HDs sem gravar'], ['recebimentos', 3, 'parcelas atrasadas']] as const)
    .map(([id, card, label]) => ({ id, card, label, n: data[id].filter(MODULES.find(m => m.id === id)!.cards[card].test!).length })).filter(a => a.n)

  const sections = [...new Set(MODULES.map(m => m.section))].map(s => ({
    name: s,
    items: [...MODULES.filter(m => m.section === s).map(m => ({ id: m.id as View, title: m.title, icon: m.icon })), ...(s === 'Comercial' ? [{ id: 'calculadora' as View, title: 'Câmera e HD', icon: IconCalculator }] : [])],
  }))
  const round = 'relative grid size-[52px] place-items-center rounded-full border border-n-200 text-n-600 hover:bg-n-50 max-md:size-11'

  return (
    <div className="flex min-h-dvh">
      {drawer && <button type="button" aria-label="Fechar menu" className="fixed inset-0 z-20 bg-n-900/40 min-[821px]:hidden" onClick={() => setDrawer(false)} />}
      <aside className={`no-print z-30 flex shrink-0 flex-col border-r border-n-200 bg-white max-[820px]:fixed max-[820px]:inset-y-0 max-[820px]:left-0 max-[820px]:w-[240px] ${drawer ? '' : 'max-[820px]:hidden'} ${mini ? 'w-[72px]' : 'w-[240px]'}`}>
        <div className="flex h-[84px] items-center gap-2 px-6 text-base text-brand-700"><IconDeviceCctv size={24} aria-hidden /><span className={mini ? 'sr-only' : ''}>Obra Certa</span></div>
        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-4">
          {sections.map(s => (
            <div key={s.name} className="mb-4">
              <p className={`px-2 py-2 text-xs text-n-500 ${mini ? 'min-[821px]:sr-only' : ''}`}>{s.name}</p>
              {s.items.map(it => (
                <button key={it.id} type="button" aria-current={view === it.id ? 'page' : undefined} title={it.title} onClick={() => go(it.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 text-left text-base ${view === it.id ? 'h-10 bg-brand-100 text-brand-700 max-md:h-11' : 'h-11 text-n-500 hover:bg-n-50'}`}>
                  <it.icon size={20} aria-hidden className={view === it.id ? '' : 'text-n-400'} /><span className={mini ? 'min-[821px]:sr-only' : 'truncate'}>{it.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <button type="button" className="m-4 flex h-11 items-center justify-center gap-2 rounded-lg text-n-500 hover:bg-n-50 max-[820px]:hidden" aria-label={mini ? 'Expandir menu' : 'Recolher menu'} onClick={() => setMini(!mini)}>
          {mini ? <IconChevronsRight size={20} /> : <><IconChevronsLeft size={20} />Recolher</>}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-[84px] items-center gap-2 border-b border-n-200 bg-white px-4">
          <button type="button" className="grid size-11 place-items-center min-[821px]:hidden" aria-label="Abrir menu" onClick={() => setDrawer(true)}><IconMenu2 size={24} /></button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl max-md:text-lg">{def?.title ?? 'Câmera e HD'}</h1>
            <p className="truncate text-xs text-n-500">{def?.section ?? 'Comercial'} / {def?.title ?? 'Câmera e HD'} · dados de exemplo</p>
          </div>
          <Popover label={`Alertas, ${alerts.length}`} className={round} align="right" button={<><IconBell size={20} />{alerts.length > 0 && <span className="absolute -top-1 -right-1 rounded bg-brand-100 px-1.5 text-xs text-brand-700">{alerts.length}</span>}</>}>
            {close => alerts.length ? alerts.map(a => <MenuItem key={a.label} icon={<IconBell size={18} />} onClick={() => { close(); go(a.id, a.card) }}>{a.n} {a.label}</MenuItem>) : <p className="p-2 text-n-500">Nenhum alerta.</p>}
          </Popover>
          <button type="button" className={`${round} max-[420px]:hidden`} aria-label="Sugerir câmera e calcular HD" onClick={() => go('calculadora')}><IconCalculator size={20} /></button>
          <button type="button" className={round} aria-label="Sobre a demonstração" onClick={() => setHelp(true)}><IconHelp size={20} /></button>
          <span role="img" aria-label="Usuário de exemplo: Instalador Demo" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700 max-md:hidden">ID</span>
        </header>

        <main className="min-w-0 p-4">
          {!data ? (
            <div role="alert" className="rounded-2xl bg-white p-10 text-center">
              <p className="mb-4">Não foi possível ler os dados salvos neste navegador.</p>
              <button type="button" className="btn mr-2" onClick={() => setData(load())}>Tentar de novo</button>
              <button type="button" className="btn btn-primary" onClick={() => setData(seed())}>Restaurar dados de exemplo</button>
            </div>
          ) : loading ? (
            <div aria-busy="true" aria-label="Carregando">
              <div className="mb-10 grid grid-cols-2 gap-4 min-[1241px]:grid-cols-5">{[0, 1, 2, 3, 4].map(i => <div key={i} className="skeleton h-[122px]" />)}</div>
              {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton mb-2 h-12" />)}
            </div>
          ) : def ? (
            <ListPage key={def.id} def={def} rows={data[def.id]} card={cards[def.id] ?? 0} setCard={i => setCards(c => ({ ...c, [def.id]: i }))}
              onAdd={() => setForm({})} onEdit={row => setForm({ row })} onDelete={setConfirm} onExport={rows => exportRows(def, rows)}
              onImport={f => importRows(def, f)} onRefresh={() => { setData(load()); setLoading(true) }} onAction={r => action(def, r)} extra={extras(def.id)} />
          ) : <Advisor onQuote={preset => { setForm({ preset }); go('orcamentos') }} />}
        </main>
      </div>

      {form && def && <RecordForm def={def} row={form.row} preset={form.preset} onClose={() => setForm(null)} onSave={r => {
        save(def.id, def.id === 'ordens' && !r.numero ? { ...r, numero: nextNumber() } : r); setForm(null); notify('Salvo.')
      }} />}
      {doc && <Document {...doc} onClose={() => setDoc(null)} />}
      {confirm && (
        <Modal title="Excluir registros?" onClose={() => setConfirm(null)}>
          <p>{confirm.length} registro(s) serão excluídos. Você poderá desfazer logo em seguida.</p>
          <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn" onClick={() => setConfirm(null)}>Cancelar</button><button type="button" className="btn btn-primary" onClick={() => remove(confirm)}>Excluir</button></div>
        </Modal>
      )}
      {help && (
        <Modal title="Sobre a demonstração" onClose={() => setHelp(false)}>
          <p>Todos os nomes e valores são fictícios. O que você altera fica salvo só neste navegador.</p>
          <p className="mt-2 text-n-600">Não digite dados reais de clientes nem senhas de câmeras.</p>
          <div className="mt-6 flex justify-end"><button type="button" className="btn" onClick={() => { setData(seed()); setCards({}); setHelp(false); notify('Dados de exemplo restaurados.') }}>Restaurar dados de exemplo</button></div>
        </Modal>
      )}
      <div role="status" className="no-print fixed inset-x-4 bottom-4 z-50 flex justify-center">
        {toast && <div className="flex items-center gap-4 rounded-xl bg-n-900 px-4 py-2 text-white">{toast.text}{toast.undo && <button type="button" className="min-h-11 underline" onClick={() => { toast.undo!(); setToast(null) }}>Desfazer</button>}</div>}
      </div>
    </div>
  )
}
