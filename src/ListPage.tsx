import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type PaginationState, type RowSelectionState, type SortingState, type VisibilityState } from '@tanstack/react-table'
import { IconArrowDown, IconArrowUp, IconChevronLeft, IconChevronRight, IconColumns3, IconDotsVertical, IconDownload, IconEdit, IconFilter, IconPlus, IconRefresh, IconSearch, IconTrash, IconUpload, IconX } from '@tabler/icons-react'
import { type ModuleDef, type Row } from './data'
import { norm } from './util'
import { MenuItem, Popover } from './ui'

export type ListProps = {
  def: ModuleDef; rows: Row[]; card: number; setCard: (i: number) => void
  onAdd: () => void; onEdit: (r: Row) => void; onDelete: (ids: string[]) => void; onExport: (rows: Row[]) => void
  onImport: (f: File) => void; onRefresh: () => void; onAction: (r?: Row) => void
  extra: { label: string; run: (r: Row) => void; show?: (r: Row) => boolean }[]
}

const TONE = { ok: 'text-ok', bad: 'text-bad', neutral: 'text-n-600' }

export default function ListPage({ def, rows, card, setCard, onAdd, onEdit, onDelete, onExport, onImport, onRefresh, onAction, extra }: ListProps) {
  const [search, setSearch] = useState('')
  const [statuses, setStatuses] = useState<string[]>([])
  const [other, setOther] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [visibility, setVisibility] = useState<VisibilityState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const file = useRef<HTMLInputElement>(null)

  const data = useMemo(() => {
    const test = def.cards[card]?.test
    const q = norm(search.trim())
    return rows.filter(r =>
      (!test || test(r)) &&
      (!statuses.length || statuses.includes(def.status(r))) &&
      (!other || def.filter?.value(r) === other) &&
      (!q || norm([def.status(r), ...def.columns.map(c => (c.text ?? c.value)(r))].join(' ')).includes(q)))
  }, [def, rows, card, search, statuses, other])

  const firstPage = () => setPagination(p => ({ ...p, pageIndex: 0 }))
  useLayoutEffect(() => { firstPage(); setSelection({}) }, [card, search, statuses, other])

  const columns = useMemo<ColumnDef<Row>[]>(() => [
    ...def.columns.map((c): ColumnDef<Row> => ({ id: c.key, header: c.label, accessorFn: c.value, sortingFn: typeof c.value(rows[0] ?? { id: '', ultima: '2000-01-01' }) === 'number' ? 'basic' : (a, b, id) => String(a.getValue(id)).localeCompare(String(b.getValue(id)), 'pt-BR'), cell: ({ row }) => String((c.text ?? c.value)(row.original)) || <span className="text-n-500">Não informado</span> })),
    { id: 'status', header: 'Status', accessorFn: def.status, cell: ({ row }) => { const s = def.status(row.original); const st = def.states[s]; return st ? <span className={`inline-flex items-center gap-1 text-xs font-normal ${TONE[st.tone]}`}><st.icon size={16} aria-hidden />{s}</span> : s } },
  ], [def, rows])

  const table = useReactTable({
    data, columns, getRowId: r => r.id,
    state: { sorting, rowSelection: selection, columnVisibility: visibility, pagination },
    onSortingChange: u => { setSorting(u); firstPage() }, onRowSelectionChange: setSelection, onColumnVisibilityChange: setVisibility, onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(), autoResetPageIndex: false,
  })

  const pages = Math.max(1, table.getPageCount())
  useLayoutEffect(() => { if (pagination.pageIndex >= pages) setPagination(p => ({ ...p, pageIndex: pages - 1 })) }, [pages, pagination.pageIndex])
  const selected = rows.filter(r => selection[r.id])
  useEffect(() => { setSelection(s => Object.fromEntries(Object.entries(s).filter(([id]) => rows.some(r => r.id === id)))) }, [rows])

  const active = statuses.length + (other ? 1 : 0)
  const filtered = active > 0 || !!search || card > 0
  const clear = () => { setSearch(''); setStatuses([]); setOther(''); setCard(0) }
  const first = data.length ? pagination.pageIndex * pagination.pageSize + 1 : 0
  const last = Math.min(data.length, (pagination.pageIndex + 1) * pagination.pageSize)
  const around = Array.from({ length: pages }, (_, i) => i).filter(i => i === 0 || i === pages - 1 || Math.abs(i - pagination.pageIndex) <= 1)
  const otherOptions = def.filter ? [...new Set(rows.map(def.filter.value))].sort() : []
  const icon = 'btn w-11 !px-0'

  return (
    <>
      <div className="mb-10 grid grid-cols-2 gap-4 min-[821px]:grid-cols-3 min-[1241px]:grid-cols-5">
        {def.cards.map((c, i) => {
          const on = card === i
          return (
            <div key={c.label} className="relative">
              {on && <span aria-hidden className="absolute inset-x-2.5 -top-1 h-6 rounded-t-2xl bg-brand-400" />}
              <button type="button" aria-pressed={on} onClick={() => setCard(on ? 0 : i)} className={`relative flex h-[122px] w-full flex-col justify-end overflow-hidden rounded-2xl p-5 text-left ${on ? 'card-on' : 'bg-white'}`}>
                {on && <c.icon size={88} aria-hidden className="absolute -right-5 top-4 opacity-10" />}
                <c.icon size={24} aria-hidden className={`absolute top-4 right-4 ${on ? '' : 'text-n-400'}`} />
                <span className="text-[32px] leading-none font-normal">{c.test ? rows.filter(c.test).length : rows.length}</span>
                <span className={`mt-2 text-base leading-tight ${on ? '' : 'text-n-500'}`}>{c.label}</span>
              </button>
            </div>
          )
        })}
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <label className="relative w-[225px] max-md:w-full">
          <span className="sr-only">Buscar em {def.title}</span>
          <IconSearch size={20} aria-hidden className="absolute top-3 left-3 text-n-400" />
          <input className="input !rounded-xl !border-n-200 !pl-10" placeholder="Buscar" value={search} onChange={e => setSearch(e.target.value)} />
        </label>
        <Popover label={`Filtros, ${active} ativos`} button={<><IconFilter size={20} />Filtros{active > 0 && <span className="rounded bg-brand-100 px-1.5 text-xs text-brand-700">{active}</span>}</>}>
          {() => (
            <>
              <p className="px-2 py-1 text-xs text-n-500">Status</p>
              {Object.keys(def.states).map(s => <label key={s} className="tap flex min-h-11 items-center gap-2 px-2"><input type="checkbox" checked={statuses.includes(s)} onChange={e => setStatuses(x => (e.target.checked ? [...x, s] : x.filter(y => y !== s)))} />{s}</label>)}
              {def.filter && <label className="field px-2 py-1">{def.filter.label}<select className="input" value={other} onChange={e => setOther(e.target.value)}><option value="">Todos</option>{otherOptions.map(o => <option key={o}>{o}</option>)}</select></label>}
            </>
          )}
        </Popover>
        {filtered && <button type="button" className="min-h-11 px-2 text-brand-700 underline" onClick={clear}>Limpar filtros</button>}
        <div className="ml-auto flex flex-wrap items-center gap-2 max-md:ml-0">
          <button type="button" className="btn" onClick={() => file.current?.click()}><IconUpload size={20} />Importar</button>
          <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onImport(f) }} />
          <button type="button" className="btn" onClick={() => onExport(data)}><IconDownload size={20} />Exportar</button>
          <button type="button" className="btn" onClick={() => onAction(selected.length === 1 ? selected[0] : undefined)}><def.action.icon size={20} />{def.action.label}</button>
          <Popover label="Configurar colunas" className={icon} align="right" button={<IconColumns3 size={20} />}>
            {() => table.getAllLeafColumns().map(c => <label key={c.id} className="tap flex min-h-11 items-center gap-2 px-2"><input type="checkbox" checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />{String(c.columnDef.header)}</label>)}
          </Popover>
          <button type="button" className={icon} aria-label="Atualizar" onClick={onRefresh}><IconRefresh size={20} /></button>
          <button type="button" className="btn btn-primary" onClick={onAdd}><IconPlus size={20} />Adicionar</button>
        </div>
      </div>

      {selected.length > 0 && (
        <div role="toolbar" aria-label="Ações em lote" className="mb-6 flex min-h-11 w-fit max-w-full flex-wrap items-center gap-1 rounded-[22px] bg-brand-50 px-2">
          <button type="button" className="grid size-11 place-items-center" aria-label="Limpar seleção" onClick={() => setSelection({})}><IconX size={18} /></button>
          <span className="pr-3" aria-live="polite">{selected.length} {selected.length === 1 ? 'selecionado' : 'selecionados'}</span>
          {selected.length === 1 && <button type="button" className="flex h-11 items-center gap-1 px-2" onClick={() => onEdit(selected[0])}><IconEdit size={18} />Editar</button>}
          <button type="button" className="flex h-11 items-center gap-1 px-2" onClick={() => onDelete(selected.map(r => r.id))}><IconTrash size={18} />Excluir</button>
          <button type="button" className="flex h-11 items-center gap-1 px-2" onClick={() => onExport(selected)}><IconDownload size={18} />Baixar</button>
        </div>
      )}

      <div className="mb-2 hidden items-center gap-2 max-[820px]:flex">
        <label className="tap grid size-11 place-items-center"><span className="sr-only">Selecionar página</span><input type="checkbox" checked={table.getRowModel().rows.length > 0 && table.getIsAllPageRowsSelected()} onChange={table.getToggleAllPageRowsSelectedHandler()} /></label>
        <label className="flex-1"><span className="sr-only">Ordenar por</span>
          <select className="input" value={sorting[0] ? `${sorting[0].id}|${sorting[0].desc ? 1 : 0}` : ''} onChange={e => { const [id, d] = e.target.value.split('|'); setSorting(id ? [{ id, desc: d === '1' }] : []); firstPage() }}>
            <option value="">Ordem original</option>
            {table.getAllLeafColumns().flatMap(c => [<option key={c.id} value={`${c.id}|0`}>{String(c.columnDef.header)}: crescente</option>, <option key={c.id + 'd'} value={`${c.id}|1`}>{String(c.columnDef.header)}: decrescente</option>])}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg bg-white">
        <table className="rtable w-full border-collapse text-left">
          <thead>
            <tr className="h-9 bg-n-200">
              <th className="w-11"><label className="tap grid size-9 w-11 place-items-center"><span className="sr-only">Selecionar página</span><input type="checkbox" checked={table.getRowModel().rows.length > 0 && table.getIsAllPageRowsSelected()} onChange={table.getToggleAllPageRowsSelectedHandler()} /></label></th>
              {table.getHeaderGroups()[0].headers.map(h => {
                const dir = h.column.getIsSorted()
                return (
                  <th key={h.id} className="px-3 whitespace-nowrap" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}>
                    <button type="button" className="flex h-9 items-center gap-1" onClick={h.column.getToggleSortingHandler()}>{flexRender(h.column.columnDef.header, h.getContext())}{dir === 'asc' && <IconArrowUp size={14} />}{dir === 'desc' && <IconArrowDown size={14} />}</button>
                  </th>
                )
              })}
              <th className="w-[55px]"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, i) => (
              <tr key={row.id} className={`h-12 ${row.getIsSelected() ? 'bg-brand-50 shadow-[inset_2px_0_0_#1B697E]' : i % 2 ? 'bg-n-50' : 'bg-white'}`}>
                <td><label className="tap grid size-11 place-items-center"><span className="sr-only">Selecionar {row.original.cliente}</span><input type="checkbox" checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} /></label></td>
                {row.getVisibleCells().map(cell => {
                  const c = def.columns.find(x => x.key === cell.column.id)
                  return <td key={cell.id} data-label={String(cell.column.columnDef.header)} title={c ? String((c.text ?? c.value)(row.original)) : undefined} className="max-w-[240px] px-3 whitespace-nowrap"><span className="block truncate">{flexRender(cell.column.columnDef.cell, cell.getContext())}</span></td>
                })}
                <td className="text-center">
                  <Popover label={`Ações de ${row.original.cliente}`} className="grid size-11 place-items-center rounded-full text-n-500 hover:bg-n-100" align="right" button={<IconDotsVertical size={18} />}>
                    {close => (
                      <>
                        <MenuItem icon={<IconEdit size={18} />} onClick={() => { close(); onEdit(row.original) }}>Editar</MenuItem>
                        <MenuItem icon={<def.action.icon size={18} />} onClick={() => { close(); onAction(row.original) }}>{def.action.label}</MenuItem>
                        {extra.filter(x => x.show?.(row.original) ?? true).map(x => <MenuItem key={x.label} icon={<IconPlus size={18} />} onClick={() => { close(); x.run(row.original) }}>{x.label}</MenuItem>)}
                        <MenuItem icon={<IconTrash size={18} />} onClick={() => { close(); onDelete([row.original.id]) }}>Excluir</MenuItem>
                      </>
                    )}
                  </Popover>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.length && <p className="p-10 text-center text-n-500">{filtered ? 'Nenhum registro com esta busca ou filtro.' : `Nada por aqui ainda. Use Adicionar para criar o primeiro ${def.singular}.`}</p>}
      </div>

      <nav aria-label="Paginação" className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <label className="flex items-center gap-2 text-n-600">Linhas<select className="input !w-20" value={pagination.pageSize} onChange={e => setPagination({ pageIndex: 0, pageSize: Number(e.target.value) })}>{[10, 20, 50].map(n => <option key={n}>{n}</option>)}</select></label>
        <div className="flex items-center gap-1">
          <button type="button" className="grid size-11 place-items-center md:size-9" aria-label="Página anterior" disabled={!pagination.pageIndex} onClick={() => table.previousPage()}><IconChevronLeft size={18} /></button>
          {around.map((i, k) => (
            <span key={i} className="flex items-center">
              {k > 0 && i - around[k - 1] > 1 && <span className="px-1 text-n-500">…</span>}
              <button type="button" aria-current={i === pagination.pageIndex ? 'page' : undefined} className={`size-11 rounded-xl border md:size-9 ${i === pagination.pageIndex ? 'border-n-500' : 'border-transparent'}`} onClick={() => table.setPageIndex(i)}>{i + 1}</button>
            </span>
          ))}
          <button type="button" className="grid size-11 place-items-center md:size-9" aria-label="Próxima página" disabled={pagination.pageIndex >= pages - 1} onClick={() => table.nextPage()}><IconChevronRight size={18} /></button>
        </div>
        <p className="text-n-600" aria-live="polite">Exibindo {first}-{last} de {data.length}</p>
      </nav>
    </>
  )
}
