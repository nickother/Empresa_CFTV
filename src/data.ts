import {
  IconAlertTriangle, IconCalendar, IconCamera, IconCash, IconCashOff, IconCircleCheck, IconCircleOff, IconClipboardList, IconClock,
  IconCurrencyReal, IconFileInvoice, IconHeadset, IconListDetails, IconLoader, IconReceipt, IconShieldCheck, IconShieldOff, IconTool, type Icon,
} from '@tabler/icons-react'
import { addDays, addMonths, dateBR, money, today, uid } from './util'
import { price } from './pricing'

export type Row = { id: string; [k: string]: any }
export type ModuleId = 'orcamentos' | 'ordens' | 'chamados' | 'manutencoes' | 'recebimentos'
export type Tone = 'ok' | 'bad' | 'neutral'
export type Field = { key: string; label: string; type?: 'text' | 'number' | 'date' | 'select'; options?: string[]; required?: boolean; init?: () => unknown }
export type Column = { key: string; label: string; value: (r: Row) => string | number; text?: (r: Row) => string }
export type ModuleDef = {
  id: ModuleId; section: string; title: string; singular: string; icon: Icon
  status: (r: Row) => string
  states: Record<string, { tone: Tone; icon: Icon }>
  cards: { label: string; icon: Icon; test?: (r: Row) => boolean }[]
  columns: Column[]
  fields: Field[]
  action: { label: string; icon: Icon }
  filter?: { label: string; value: (r: Row) => string }
}

export const TECNICOS = ['Ana Ribeiro', 'Bruno Lima', 'Carla Souza']
export const CHECKLIST = ['Câmeras fixadas e alinhadas', 'Gravação no HD conferida', 'Acesso remoto testado no celular do cliente', 'Senhas entregues ao cliente', 'Fonte ou nobreak conferidos', 'Cliente orientado sobre o uso']
export const MOTIVOS = ['Senha do Wi-Fi trocada', 'Troca de operadora de internet', 'Aplicativo desconfigurado', 'Queima por oscilação elétrica', 'Câmera sem imagem', 'HD não está gravando']
const FORA_DA_GARANTIA = MOTIVOS.slice(0, 4)
export const GARANTIA_DIAS = 90

export const coverage = (r: Row) => (!FORA_DA_GARANTIA.includes(r.motivo) && r.instalacao && addDays(r.instalacao, GARANTIA_DIAS) >= r.abertura ? 'Garantia' : 'Cobrado')
export const nextVisit = (r: Row) => addMonths(r.ultima, Number(r.meses) || 6)
const done = (r: Row) => CHECKLIST.filter((_, i) => r.check?.[i]).length

const osStatus = (r: Row): string => (r.situacao !== 'Concluída' && r.data < today() ? 'Atrasada' : r.situacao)
const callStatus = (r: Row) => (r.resolvido === 'Sim' ? 'Resolvido' : r.abertura < addDays(today(), -3) ? 'Parado' : 'Aberto')
const planStatus = (r: Row) => (nextVisit(r) < today() ? 'Vencida' : nextVisit(r) <= addDays(today(), 30) ? 'A vencer' : 'Em dia')
const billStatus = (r: Row) => (r.pago === 'Sim' ? 'Pago' : r.vencimento < today() ? 'Atrasado' : 'A vencer')

const col = (key: string, label: string, value?: Column['value'], text?: Column['text']): Column => ({ key, label, value: value ?? (r => r[key] ?? ''), text })
const dateCol = (key: string, label: string, get: (r: Row) => string = r => r[key]) => col(key, label, get, r => dateBR(get(r)))
const moneyCol = (key: string, label: string, get: (r: Row) => number = r => Number(r[key]) || 0) => col(key, label, get, r => money(get(r)))
const cliente: Field = { key: 'cliente', label: 'Cliente', required: true }
const date = (key: string, label: string, offset = 0): Field => ({ key, label, type: 'date', required: true, init: () => addDays(today(), offset) })
const num = (key: string, label: string, init: number): Field => ({ key, label, type: 'number', init: () => init })
const select = (key: string, label: string, options: string[]): Field => ({ key, label, type: 'select', options, init: () => options[0] })

export const MODULES: ModuleDef[] = [
  {
    id: 'orcamentos', section: 'Comercial', title: 'Orçamentos', singular: 'orçamento', icon: IconFileInvoice,
    status: r => r.situacao,
    states: { Aprovado: { tone: 'ok', icon: IconCircleCheck }, Recusado: { tone: 'bad', icon: IconCircleOff }, Aguardando: { tone: 'neutral', icon: IconClock } },
    cards: [
      { label: 'Orçamentos', icon: IconListDetails },
      { label: 'Aguardando', icon: IconClock, test: r => r.situacao === 'Aguardando' },
      { label: 'Aprovados', icon: IconCircleCheck, test: r => r.situacao === 'Aprovado' },
      { label: 'Recusados', icon: IconCircleOff, test: r => r.situacao === 'Recusado' },
      { label: 'Abaixo do preço mínimo', icon: IconAlertTriangle, test: r => price(r).total < price(r).min },
    ],
    columns: [col('cliente', 'Cliente'), col('servico', 'Serviço'), dateCol('data', 'Data'), moneyCol('equipVenda', 'Equipamentos'), moneyCol('mao', 'Mão de obra', r => price(r).service), moneyCol('valor', 'Total'), col('margemReal', 'Margem', r => price(r).realMargin, r => `${Math.round(price(r).realMargin * 100)}%`)],
    fields: [
      cliente, { key: 'servico', label: 'Serviço', required: true }, date('data', 'Data'), select('situacao', 'Situação', ['Aguardando', 'Aprovado', 'Recusado']),
      num('equipCusto', 'Custo dos equipamentos (R$)', 0), num('equipVenda', 'Venda dos equipamentos (R$)', 0),
      num('horasInstalacao', 'Horas de instalação', 6), num('horasConfig', 'Horas de configuração', 2), num('valorHora', 'Valor da hora (R$)', 60),
      num('km', 'Deslocamento total (km)', 30), num('custoKm', 'Custo por km (R$)', 1.2), num('desgaste', 'Ferramentas e consumíveis (R$)', 50),
      num('imposto', 'Imposto (%)', 6), num('margem', 'Margem desejada (%)', 20), { key: 'valor', label: 'Preço cobrado (R$)', type: 'number', required: true },
    ],
    action: { label: 'Gerar proposta', icon: IconReceipt },
  },
  {
    id: 'ordens', section: 'Operação', title: 'Ordens de serviço', singular: 'ordem de serviço', icon: IconTool,
    status: osStatus,
    states: { 'Concluída': { tone: 'ok', icon: IconCircleCheck }, Atrasada: { tone: 'bad', icon: IconCircleOff }, Agendada: { tone: 'neutral', icon: IconCalendar }, 'Em andamento': { tone: 'neutral', icon: IconLoader } },
    cards: [
      { label: 'Ordens de serviço', icon: IconClipboardList },
      { label: 'Agendadas', icon: IconCalendar, test: r => osStatus(r) === 'Agendada' },
      { label: 'Em andamento', icon: IconLoader, test: r => osStatus(r) === 'Em andamento' },
      { label: 'Concluídas', icon: IconCircleCheck, test: r => r.situacao === 'Concluída' },
      { label: 'Atrasadas', icon: IconCircleOff, test: r => osStatus(r) === 'Atrasada' },
    ],
    columns: [col('numero', 'Nº'), col('cliente', 'Cliente'), col('endereco', 'Endereço'), dateCol('data', 'Data'), col('tecnico', 'Técnico'), col('checklist', 'Checklist', done, r => `${done(r)} de ${CHECKLIST.length}`), col('fotos', 'Fotos', r => r.fotos?.length ?? 0)],
    fields: [cliente, { key: 'endereco', label: 'Endereço', required: true }, date('data', 'Data', 2), select('tecnico', 'Técnico', TECNICOS), select('situacao', 'Situação', ['Agendada', 'Em andamento', 'Concluída'])],
    action: { label: 'Termo de garantia', icon: IconShieldCheck },
    filter: { label: 'Técnico', value: r => r.tecnico },
  },
  {
    id: 'chamados', section: 'Operação', title: 'Chamados', singular: 'chamado', icon: IconHeadset,
    status: callStatus,
    states: { Resolvido: { tone: 'ok', icon: IconCircleCheck }, Parado: { tone: 'bad', icon: IconCircleOff }, Aberto: { tone: 'neutral', icon: IconClock } },
    cards: [
      { label: 'Chamados', icon: IconHeadset },
      { label: 'Abertos', icon: IconClock, test: r => r.resolvido !== 'Sim' },
      { label: 'Parados há mais de 3 dias', icon: IconCircleOff, test: r => callStatus(r) === 'Parado' },
      { label: 'Em garantia', icon: IconShieldCheck, test: r => coverage(r) === 'Garantia' },
      { label: 'Cobrados à parte', icon: IconCurrencyReal, test: r => coverage(r) === 'Cobrado' },
    ],
    columns: [col('cliente', 'Cliente'), col('motivo', 'Motivo'), dateCol('abertura', 'Aberto em'), dateCol('instalacao', 'Instalado em'), col('cobertura', 'Cobertura', coverage), moneyCol('taxa', 'A cobrar', r => (coverage(r) === 'Cobrado' ? Number(r.taxa) || 0 : 0))],
    fields: [cliente, select('motivo', 'Motivo', MOTIVOS), date('abertura', 'Aberto em'), date('instalacao', 'Instalado em', -120), num('taxa', 'Taxa de visita (R$)', 120), select('resolvido', 'Resolvido', ['Não', 'Sim'])],
    action: { label: 'Responder cliente', icon: IconHeadset },
    filter: { label: 'Cobertura', value: coverage },
  },
  {
    id: 'manutencoes', section: 'Recorrência', title: 'Manutenções', singular: 'plano de manutenção', icon: IconCamera,
    status: planStatus,
    states: { 'Em dia': { tone: 'ok', icon: IconShieldCheck }, Vencida: { tone: 'bad', icon: IconShieldOff }, 'A vencer': { tone: 'neutral', icon: IconClock } },
    cards: [
      { label: 'Planos ativos', icon: IconListDetails },
      { label: 'Em dia', icon: IconShieldCheck, test: r => planStatus(r) === 'Em dia' },
      { label: 'A vencer em 30 dias', icon: IconClock, test: r => planStatus(r) === 'A vencer' },
      { label: 'Vencidas', icon: IconShieldOff, test: r => planStatus(r) === 'Vencida' },
      { label: 'HD sem gravar', icon: IconAlertTriangle, test: r => r.hd === 'Falha' },
    ],
    columns: [col('cliente', 'Cliente'), col('cameras', 'Câmeras', r => Number(r.cameras) || 0), col('meses', 'Intervalo', r => Number(r.meses), r => `${r.meses} meses`), dateCol('ultima', 'Última visita'), dateCol('proxima', 'Próxima visita', nextVisit), col('hd', 'HD na última visita', r => (r.hd === 'Falha' ? 'Sem gravar' : 'Gravando')), moneyCol('mensalidade', 'Mensalidade')],
    fields: [cliente, num('cameras', 'Câmeras', 8), select('meses', 'Intervalo (meses)', ['3', '6', '12']), date('ultima', 'Última visita'), select('hd', 'HD na última visita', ['Gravando', 'Falha']), num('mensalidade', 'Mensalidade (R$)', 90)],
    action: { label: 'Registrar visita', icon: IconCircleCheck },
    filter: { label: 'HD', value: r => (r.hd === 'Falha' ? 'Sem gravar' : 'Gravando') },
  },
  {
    id: 'recebimentos', section: 'Financeiro', title: 'Recebimentos', singular: 'recebimento', icon: IconCash,
    status: billStatus,
    states: { Pago: { tone: 'ok', icon: IconCash }, Atrasado: { tone: 'bad', icon: IconCashOff }, 'A vencer': { tone: 'neutral', icon: IconCalendar } },
    cards: [
      { label: 'Parcelas', icon: IconListDetails },
      { label: 'Pagas', icon: IconCash, test: r => r.pago === 'Sim' },
      { label: 'A vencer', icon: IconCalendar, test: r => billStatus(r) === 'A vencer' },
      { label: 'Atrasadas', icon: IconCashOff, test: r => billStatus(r) === 'Atrasado' },
    ],
    columns: [col('cliente', 'Cliente'), col('referencia', 'Referência'), col('parcela', 'Parcela'), dateCol('vencimento', 'Vencimento'), moneyCol('valor', 'Valor')],
    fields: [cliente, { key: 'referencia', label: 'Referência', required: true }, { key: 'parcela', label: 'Parcela', init: () => '1/1' }, date('vencimento', 'Vencimento', 15), { key: 'valor', label: 'Valor (R$)', type: 'number', required: true }, select('pago', 'Pago', ['Não', 'Sim'])],
    action: { label: 'Cobrar no WhatsApp', icon: IconCash },
  },
]

/** Dados fictícios, relativos à data de hoje. */
export function seed(): Record<ModuleId, Row[]> {
  const names = ['Condomínio Ipê Roxo', 'Padaria Três Irmãos', 'Clínica São Lucas', 'Mercado Bom Preço', 'Oficina do Valdir', 'Escola Pequeno Sábio', 'Farmácia Central', 'Residência Márcia Alves', 'Depósito Andrade', 'Restaurante Sabor & Cia', 'Galpão JR Logística', 'Loja Ponto Azul', 'Academia Movimento', 'Residência João Peçanha', 'Igreja Esperança', 'Posto Avenida', 'Consultório Dra. Íris', 'Edifício Aurora', 'Pet Shop Amigo Fiel', 'Sítio Boa Vista', 'Açougue do Zé', 'Hotel Serrano', 'Papelaria Lápis de Cor', 'Residência Célia Nunes']
  const ruas = ['Rua das Acácias, 120', 'Av. Brasil, 2040', 'Rua do Comércio, 35', 'Alameda Santos, 88', 'Rua XV de Novembro, 410']
  const make = (count: number, f: (i: number) => object): Row[] => Array.from({ length: count }, (_, i) => ({ id: uid(), cliente: names[(i * 7 + count) % names.length], ...f(i) }))
  const t = today()
  return {
    orcamentos: make(23, i => {
      const cams = 4 + (i % 4) * 4
      const r = { servico: `Instalação de ${cams} câmeras`, data: addDays(t, -i * 3), situacao: ['Aguardando', 'Aprovado', 'Aguardando', 'Recusado', 'Aprovado'][i % 5], equipCusto: cams * 210, equipVenda: cams * 252, horasInstalacao: cams, horasConfig: 2 + (i % 3), valorHora: 60, km: 20 + (i % 5) * 12, custoKm: 1.2, desgaste: 40 + cams * 3, imposto: 6, margem: 20, valor: 0 }
      const p = price({ id: '', ...r })
      r.valor = Math.round((i % 6 === 4 ? p.min * 0.88 : p.suggested) / 10) * 10
      return r
    }),
    ordens: make(18, i => ({ numero: 1040 + i, endereco: ruas[i % ruas.length], data: addDays(t, [3, 0, -6, -2, 8, -14][i % 6]), tecnico: TECNICOS[i % 3], situacao: ['Agendada', 'Em andamento', 'Concluída', 'Agendada', 'Agendada', 'Concluída'][i % 6], check: CHECKLIST.map((_, k) => i % 6 === 2 || i % 6 === 5 || (i % 6 === 1 && k < 3)), fotos: [] })),
    chamados: make(16, i => ({ motivo: MOTIVOS[i % MOTIVOS.length], abertura: addDays(t, -[0, 1, 9, 20, 2, 5][i % 6]), instalacao: addDays(t, -[30, 200, 60, 400][i % 4]), taxa: 120, resolvido: i % 3 === 0 ? 'Sim' : 'Não' })),
    manutencoes: make(14, i => ({ cameras: 4 + (i % 5) * 4, meses: ['6', '3', '12'][i % 3], ultima: addDays(t, -[40, 100, 200, 170, 20, 380][i % 6]), hd: i % 7 === 2 ? 'Falha' : 'Gravando', mensalidade: 70 + (i % 5) * 30 })),
    recebimentos: make(26, i => ({ referencia: `OS ${1040 + (i % 18)}`, parcela: `${(i % 2) + 1}/2`, vencimento: addDays(t, [-20, -4, 6, 18, -45, 30][i % 6]), valor: 450 + (i % 7) * 190, pago: i % 6 === 0 || i % 5 === 0 ? 'Sim' : 'Não' })),
  }
}
