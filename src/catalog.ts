/**
 * Linha de câmeras Intelbras, extraída das páginas e fichas técnicas oficiais (intelbras.com) em dezembro de 2026.
 * A extração foi automática: confirme o modelo na ficha antes de vender.
 */
import data from './intelbras.json'
import { OBJETIVOS, type Answers, type Suggestion } from './advisor'
import { norm } from './util'

export type Camera = {
  m: string; d: string; u: string; c: string; t: string; mp: number | null; l: number[]; ir: number | null
  cor: boolean; ip: number | null; mic: boolean; poe: boolean; ia: boolean; z: number | null; f: string; int: boolean; tags: string[]
}
export const CAMERAS = data as Camera[]
export const LINHAS: Record<string, string> = { ip: 'IP', 'multi-hd': 'Multi HD', hdcvi: 'HDCVI', 'wi-fi': 'Wi-Fi', especiais: 'Especiais' }
export const url = (c: Camera) => `https://www.intelbras.com${c.u}`

// sensor com cerca de 6,4 mm de largura: 2,8 mm ≈ 98°, 3,6 mm ≈ 83°, 12 mm ≈ 30°
export const alcanceDe = (mp: number, lente: number, ppm: number) => (Math.sqrt((mp * 1e6 * 16) / 9) * lente) / (ppm * 6.4)

export const ficha = (c: Camera) => [
  c.mp && `${String(c.mp).replace('.', ',')} MP`,
  c.l.length > 0 && `lente ${[...new Set(c.l)].map(x => String(x).replace('.', ',')).join(c.l[1] - c.l[0] > 1 ? ' a ' : ' ou ')} mm`,
  c.ir && `noite até ${c.ir} m`,
  c.cor && 'colorida à noite',
  c.ip && `IP${c.ip}`,
  c.mic && 'microfone',
  c.poe && 'PoE',
  c.z && `zoom ${c.z}x`,
].filter(Boolean).join(' · ')

// tipos de câmera que só servem a um pedido específico
const ESPECIFICOS = ['termica', 'oculta', 'explosao', 'corrosao', 'veicular', 'contagem', 'lampada']

export type Problema = { texto: string; grave: boolean }

/** Por que este modelo não atende ao caso. "grave" = não serve; o resto é ressalva que o técnico pode contornar. */
export function problemas(c: Camera, a: Answers, s: Suggestion): Problema[] {
  const out: Problema[] = []
  const nao = (texto: string, grave = true) => out.push({ texto, grave })
  const externo = a.local !== 'Interno'
  const placa = a.objetivo === 'Ler placa de veículo'
  const solar = a.infra === 'Sem energia ou internet no ponto'
  const movel = c.tags.includes('bateria') || c.tags.includes('4g')

  if (solar) { if (!movel) nao('Precisa de energia e rede no ponto.') }
  else {
    if (a.infra === 'Cabo coaxial já instalado' && c.t !== 'Coaxial') nao('Não funciona no cabo coaxial.')
    if (a.infra === 'Só há Wi-Fi' && c.t !== 'Wi-Fi') nao('Não tem Wi-Fi.')
    if (a.infra === 'Cabo de rede novo (IP com PoE)') { if (c.t !== 'IP') nao('Não é câmera IP de cabo.'); else if (!c.poe) nao('A ficha não indica PoE.') }
    if (movel) nao('É modelo a bateria ou 4G, para local sem infraestrutura.')
  }
  if (externo && c.int) nao('É câmera de uso interno.')
  else if (externo && (!c.ip || c.ip < (a.local === 'Externo coberto' ? 66 : 67))) nao(c.ip ? `IP${c.ip}, abaixo do exigido para este local.` : 'A ficha não informa proteção contra chuva.')

  if (placa) { if (!c.tags.includes('lpr')) nao('Não lê placa: é preciso câmera LPR.') }
  else if (c.tags.includes('lpr')) nao('É câmera dedicada a placa.')
  if (c.tags.some(t => ESPECIFICOS.includes(t))) nao('É câmera de aplicação específica.')
  if (c.tags.includes('facial') && a.nivel !== 'Completo') nao('Reconhecimento facial é acima do nível de investimento.', false)
  if (c.tags.includes('fisheye') && a.finalidade !== 'Visão geral de salão ou corredor') nao('Fisheye distorce detalhes.')
  if (c.tags.includes('panoramica') && a.finalidade !== 'Visão geral de salão ou corredor' && a.finalidade !== 'Área externa ou perímetro') nao('Panorâmica espalha os pixels e perde detalhe.')
  if (c.tags.includes('ptz') && !solar && !(c.t === 'Wi-Fi' && !externo && OBJETIVOS[a.objetivo] <= 125)) nao('É giratória: só olha para um lado por vez.')

  if (!c.mp) nao('Resolução não confirmada.')
  else if (c.mp < s.mp) nao(`${c.mp} MP, abaixo dos ${s.mp} MP necessários.`)
  if (!c.l.length) nao('Lente não informada na ficha.', false)
  else if (c.mp && alcanceDe(c.mp, Math.max(...c.l), OBJETIVOS[a.objetivo]) < a.distancia * 0.95) nao(`A lente não alcança ${a.distancia} m para este objetivo.`, false)

  if (a.noite === 'Precisa de imagem colorida à noite' && !c.cor) nao('Não faz imagem colorida à noite.')
  if (externo || a.noite === 'Escuro total') {
    if (!c.ir && !c.cor) nao('Visão noturna não informada na ficha.', false)
    else if (c.ir && c.ir < a.distancia) nao(`Visão noturna de ${c.ir} m, menor que a distância.`, false)
  }
  if (a.audio && !c.mic) nao('Sem microfone embutido.', false)
  return out
}

const serie = (c: Camera) => { const n = c.m.match(/\b(\d)\d{3}\b/); return !n || /^iM|^VHL|^VHC|^VIPC/i.test(c.m) ? 1 : Number(n[1]) }

function pontos(c: Camera, a: Answers, s: Suggestion) {
  const alvo = a.nivel === 'Econômico' ? 1 : a.nivel === 'Intermediário' ? 3 : 5
  const lente = Number(s.lente.replace(' mm', '').replace(',', '.'))
  return Math.abs(serie(c) - alvo)
    + ((c.mp ?? 0) - s.mp) * 0.6
    + (c.l.length ? (lente >= Math.min(...c.l) - 0.5 && lente <= Math.max(...c.l) + 0.5 ? 0 : 1) : 2)
    + (s.formato.startsWith('Dome') && c.f !== 'dome' ? 0.5 : s.formato === 'Bullet' && c.f === 'dome' ? 0.5 : 0)
    + (a.alertas && !c.ia ? 0.8 : 0)
    + (c.m.includes('+ ') && /sd/i.test(c.m) ? 0.3 : 0) // versão com cartão: mostra a câmera sozinha antes
}

export function indicar(a: Answers, s: Suggestion) {
  const avaliadas = CAMERAS.map(c => ({ c, p: problemas(c, a, s) })).filter(x => !x.p.some(y => y.grave))
  const ordem = (x: (typeof avaliadas)[number], y: (typeof avaliadas)[number]) => x.p.length - y.p.length || pontos(x.c, a, s) - pontos(y.c, a, s) || x.c.m.localeCompare(y.c.m)
  return {
    atendem: avaliadas.filter(x => !x.p.length).sort(ordem).map(x => x.c),
    ressalva: avaliadas.filter(x => x.p.length).sort(ordem).map(x => x.c),
  }
}

export function buscar(texto: string, linha: string) {
  const termos = norm(texto).split(/\s+/).filter(Boolean)
  return CAMERAS.filter(c => (!linha || c.c === linha) && termos.every(t => norm(`${c.m} ${c.d} ${ficha(c)}`).includes(t)))
}
