import { FINALIDADES, INFRAS, LOCAIS, NOITES, OBJETIVOS, aplicarFinalidade, type Answers } from './advisor'
import { norm } from './util'

export type Analysis = { answers: Partial<Answers>; analise: string; cuidados: string[]; ouvido?: string; origem: 'IA' | 'palavras-chave' }

/** Junta o que foi entendido do texto ao formulário: primeiro a finalidade, depois os ajustes. */
export function merge(a: Answers, found: Partial<Answers>): Answers {
  const base = found.finalidade ? aplicarFinalidade(a, found.finalidade) : a
  return { ...base, ...found }
}

const REGRAS: [RegExp, keyof typeof FINALIDADES][] = [
  [/\bplaca/, 'Ler placa de veículo'],
  [/\b(caixa|dinheiro|nota|notas|troco|pdv|cedula)/, 'Monitorar o caixa'],
  [/\b(crianca|bebe|idoso|idosa|cachorro|gato|pet|animal|baba)/, 'Criança, idoso ou animal em casa'],
  [/\b(balcao|atendimento|recepcao)/, 'Balcão ou atendimento'],
  [/\b(estoque|deposito|almoxarifado|mercadoria)/, 'Estoque ou depósito'],
  [/\b(garagem|carro|carros|veiculo|veiculos|estacionamento)/, 'Garagem ou portão de veículos'],
  [/\b(entrada|porta|portaria|portao|visitante)/, 'Entrada ou porta de pessoas'],
  [/\b(perimetro|muro|quintal|externa|externo|rua|fundos|calcada|terreno|invasao)/, 'Área externa ou perímetro'],
  [/\b(corredor|salao|geral|loja toda)/, 'Visão geral de salão ou corredor'],
]

/** Leitura simples por palavras-chave, usada sem chave de IA ou quando a IA falha. */
export function interpretLocal(texto: string): Analysis {
  const t = norm(texto)
  const found: Partial<Answers> = {}
  const regra = REGRAS.find(([re]) => re.test(t))
  if (regra) found.finalidade = regra[1]
  if (/\b(externa|externo|lado de fora|chuva|quintal|muro|rua|calcada|ao ar livre)/.test(t)) found.local = LOCAIS[2]
  else if (/\b(interno|interna|dentro)\b/.test(t)) found.local = LOCAIS[0]
  const metros = t.match(/(\d+(?:[.,]\d+)?)\s*(?:m\b|metros?)/)
  if (metros) found.distancia = Math.min(200, Number(metros[1].replace(',', '.')))
  const qtd = t.match(/(\d+)\s*cameras?/)
  if (qtd) found.quantidade = Math.min(256, Number(qtd[1]))
  if (/\bcolorid/.test(t)) found.noite = NOITES[2]
  else if (/\b(escuro|sem luz|apagad|sem iluminacao)/.test(t)) found.noite = NOITES[1]
  if (/\b(sem energia|sem internet|solar)/.test(t)) found.infra = INFRAS[3]
  else if (/\b(coaxial|cabo antigo|dvr)/.test(t)) found.infra = INFRAS[1]
  else if (/\b(wi-?fi|sem fio)/.test(t)) found.infra = INFRAS[2]
  if (/\bsem (audio|som)/.test(t)) found.audio = false
  else if (/\b(audio|ouvir|conversa|falar pela camera)/.test(t)) found.audio = true
  const n = Object.keys(found).length
  return {
    answers: found, cuidados: [], origem: 'palavras-chave',
    analise: n ? `Reconheci ${[found.finalidade && `a finalidade "${found.finalidade}"`, found.distancia && `${found.distancia} m`, found.quantidade && `${found.quantidade} câmeras`].filter(Boolean).join(', ') || 'detalhes do local'}. Confira os campos abaixo.`
      : 'Não reconheci a finalidade no texto. Escolha os campos abaixo.',
  }
}

export const ENUMS = {
  finalidade: Object.keys(FINALIDADES), local: [...LOCAIS], objetivo: Object.keys(OBJETIVOS), noite: [...NOITES], infra: [...INFRAS],
}
