/**
 * Sugestão de câmera por regras. As distâncias usam a densidade de pixels da norma IEC 62676-4 (DORI)
 * e ângulos de visão típicos por lente. São estimativas: confirme na ficha técnica do modelo.
 */
export const USOS = ['Residência', 'Condomínio', 'Comércio ou loja', 'Escola ou clínica', 'Indústria ou galpão', 'Estacionamento', 'Sítio ou obra'] as const
export const LOCAIS = ['Interno', 'Externo coberto', 'Externo exposto a sol e chuva'] as const
export const OBJETIVOS = {
  'Perceber que há movimento': 25,
  'Acompanhar o que a pessoa faz': 62.5,
  'Reconhecer alguém conhecido': 125,
  'Identificar um desconhecido': 250,
  'Ler placa de veículo': 250,
  'Ler notas e detalhes nas mãos': 500, // critério prático, acima da escala da norma
} as const

const INTERNO = 'Interno', COBERTO = 'Externo coberto', EXPOSTO = 'Externo exposto a sol e chuva'
type Finalidade = { local: string; objetivo: keyof typeof OBJETIVOS; distancia: number; mpMinimo: number; requisitos: string[]; porque: string; atencao?: string }

export const FINALIDADES = {
  'Monitorar o caixa': { local: INTERNO, objetivo: 'Ler notas e detalhes nas mãos', distancia: 2, mpMinimo: 4, porque: 'No caixa é preciso distinguir o valor das notas e o troco.', requisitos: ['Instalar acima do caixa, olhando as mãos e a gaveta', 'WDR, para a luz da vitrine não estourar a imagem', 'Ao menos 20 quadros por segundo, para não perder o movimento das mãos'], atencao: 'Faça um teste com uma nota no balcão antes de entregar. Evite filmar o teclado onde o cliente digita a senha.' },
  'Entrada ou porta de pessoas': { local: COBERTO, objetivo: 'Identificar um desconhecido', distancia: 3, mpMinimo: 2, porque: 'Na entrada o rosto de quem chega precisa ficar nítido.', requisitos: ['WDR, por causa da contraluz da porta', 'Altura de 2,2 a 2,8 m, para pegar o rosto e não o topo da cabeça'] },
  'Área externa ou perímetro': { local: EXPOSTO, objetivo: 'Reconhecer alguém conhecido', distancia: 10, mpMinimo: 2, porque: 'Fora de casa a ocorrência mais provável é à noite.', requisitos: ['Detecção de linha ou área, para avisar de invasão'] },
  'Garagem ou portão de veículos': { local: EXPOSTO, objetivo: 'Reconhecer alguém conhecido', distancia: 6, mpMinimo: 4, porque: 'É preciso ver o carro e quem está nele.', requisitos: ['WDR ou compensação de farol, para os faróis não cegarem a câmera'] },
  'Ler placa de veículo': { local: EXPOSTO, objetivo: 'Ler placa de veículo', distancia: 8, mpMinimo: 2, porque: 'Placa pede câmera própria para isso.', requisitos: ['Obturador rápido e iluminação infravermelha para placa'] },
  'Balcão ou atendimento': { local: INTERNO, objetivo: 'Identificar um desconhecido', distancia: 3, mpMinimo: 4, porque: 'No balcão importa o rosto e o que é entregue.', requisitos: ['WDR, se houver porta ou vitrine ao fundo'] },
  'Visão geral de salão ou corredor': { local: INTERNO, objetivo: 'Acompanhar o que a pessoa faz', distancia: 6, mpMinimo: 2, porque: 'O objetivo é acompanhar o movimento, com poucas câmeras.', requisitos: ['Instalar no canto, para cobrir o maior ângulo'] },
  'Estoque ou depósito': { local: INTERNO, objetivo: 'Acompanhar o que a pessoa faz', distancia: 8, mpMinimo: 2, porque: 'É preciso ver quem mexe na mercadoria, mesmo com a luz apagada.', requisitos: ['Visão noturna com infravermelho, porque o local fica apagado'] },
  'Criança, idoso ou animal em casa': { local: INTERNO, objetivo: 'Reconhecer alguém conhecido', distancia: 4, mpMinimo: 2, porque: 'A família acompanha pelo celular.', requisitos: ['Áudio nos dois sentidos, para falar pela câmera', 'Visão noturna com infravermelho'], atencao: 'Avise cuidadores e empregados de que há câmera. Não instale em banheiro.' },
} satisfies Record<string, Finalidade>
export const NOITES = ['Há alguma luz à noite', 'Escuro total', 'Precisa de imagem colorida à noite'] as const
export const INFRAS = ['Cabo de rede novo (IP com PoE)', 'Cabo coaxial já instalado', 'Só há Wi-Fi', 'Sem energia ou internet no ponto'] as const
export const NIVEIS = ['Econômico', 'Intermediário', 'Completo'] as const

export type Answers = {
  finalidade: keyof typeof FINALIDADES
  uso: (typeof USOS)[number]; local: (typeof LOCAIS)[number]; objetivo: keyof typeof OBJETIVOS
  distancia: number; noite: (typeof NOITES)[number]; infra: (typeof INFRAS)[number]
  nivel: (typeof NIVEIS)[number]; quantidade: number; audio: boolean; alertas: boolean
}

export const INITIAL: Answers = {
  finalidade: 'Monitorar o caixa', uso: 'Comércio ou loja', local: 'Interno', objetivo: 'Ler notas e detalhes nas mãos', distancia: 2, noite: 'Há alguma luz à noite',
  infra: 'Cabo de rede novo (IP com PoE)', nivel: 'Intermediário', quantidade: 4, audio: false, alertas: true,
}

/** Ao escolher a finalidade, preenche local, objetivo e distância; o técnico pode ajustar. */
export function aplicarFinalidade(a: Answers, finalidade: Answers['finalidade']): Answers {
  const f: Finalidade = FINALIDADES[finalidade]
  return { ...a, finalidade, local: f.local as Answers['local'], objetivo: f.objetivo, distancia: f.distancia }
}

const LENTES = [{ mm: '2,8 mm', angulo: 100 }, { mm: '3,6 mm', angulo: 85 }, { mm: '6 mm', angulo: 55 }, { mm: '12 mm', angulo: 28 }]
const PIXELS: Record<number, number> = { 2: 1920, 4: 2560, 8: 3840 }
export const reach = (mp: number, angulo: number, ppm: number) => PIXELS[mp] / (ppm * 2 * Math.tan((angulo * Math.PI) / 360))

export type Suggestion = {
  nome: string; tecnologia: string; formato: string; mp: number; lente: string; alcance: number; atende: boolean
  requisitos: string[]; motivos: string[]; avisos: string[]
}

export function suggest(a: Answers): Suggestion {
  const ppm = OBJETIVOS[a.objetivo]
  const placa = a.objetivo === 'Ler placa de veículo'
  const interno = a.local === 'Interno'
  const coaxial = a.infra === 'Cabo coaxial já instalado'
  const wifi = a.infra === 'Só há Wi-Fi'
  const solar = a.infra === 'Sem energia ou internet no ponto'
  const fim: Finalidade = FINALIDADES[a.finalidade]
  const motivos: string[] = []
  const avisos: string[] = []

  // resolução e lente: a menor combinação que cobre a distância, preferindo a lente mais aberta
  const resolucoes = wifi || solar ? [2, 4] : [2, 4, 8]
  const piso = a.nivel === 'Econômico' ? 0 : a.nivel === 'Intermediário' ? 1 : 2
  // a finalidade manda: o nível de investimento nunca fica abaixo do mínimo dela
  const suficientes = resolucoes.filter(r => r >= fim.mpMinimo)
  // para placa o que decide é a câmera dedicada e a lente, não mais megapixels
  const opcoes = placa ? [2] : suficientes.slice(Math.min(Math.max(piso - (resolucoes.length - suficientes.length), 0), suficientes.length - 1))
  let mp = opcoes[opcoes.length - 1], lente = LENTES[LENTES.length - 1], atende = false
  busca: for (const l of LENTES) for (const r of opcoes) {
    if (reach(r, l.angulo, ppm) >= a.distancia) { mp = r; lente = l; atende = true; break busca }
  }
  const alcance = reach(mp, lente.angulo, ppm)

  let formato = interno ? 'Dome' : 'Bullet'
  if (!interno && (a.uso === 'Condomínio' || a.uso === 'Escola ou clínica')) { formato = 'Dome antivandalismo'; motivos.push('Local com circulação de pessoas: carcaça resistente a pancada (IK10).') }
  else motivos.push(interno ? 'Dome é discreta e fica bem no teto.' : 'Bullet tem infravermelho mais forte e é visível, o que inibe.')
  if (placa) formato = 'Câmera LPR (leitura de placas)'

  const requisitos = ['Compatível com ONVIF, para funcionar com gravador de outra marca', 'Compressão H.265, para gastar menos HD']
  if (!interno) requisitos.push(a.local === 'Externo coberto' ? 'Proteção IP66 ou maior' : 'Proteção IP67 contra chuva e poeira')
  requisitos.unshift(...fim.requisitos)
  if (!interno || a.noite === 'Escuro total') requisitos.unshift(`Visão noturna com infravermelho de ao menos ${Math.ceil(a.distancia * 1.3)} m`)
  if (mp === 2) requisitos.push('Full HD real (1920 × 1080)')
  if (fim.atencao) avisos.push(fim.atencao)
  if (a.noite === 'Precisa de imagem colorida à noite') { requisitos.push('Sensor de baixa luz com LED de luz branca'); motivos.push('Cor à noite ajuda a descrever roupa e veículo.') }
  if (a.objetivo === 'Identificar um desconhecido' || placa) requisitos.push('WDR, para não perder o rosto ou a placa na contraluz')
  if (a.audio) requisitos.push('Microfone integrado')
  if (a.alertas) requisitos.push('Detecção de pessoa e veículo, para reduzir alarme falso')

  let tecnologia = 'IP com PoE'
  if (coaxial) { tecnologia = 'HD analógica (HDCVI, TVI ou AHD) com DVR'; motivos.push('Aproveita o cabo existente e evita quebrar parede.') }
  else if (wifi) { tecnologia = 'IP Wi-Fi'; avisos.push('Teste o sinal no ponto antes de vender. Wi-Fi fraco gera chamado. Inclua isso na proposta.') }
  else if (solar) { tecnologia = 'Solar com bateria e chip 4G'; avisos.push('Grava por evento e depende do sinal da operadora. O plano de dados é custo mensal do cliente.') }
  else motivos.push('Um cabo leva imagem e energia, com menos fontes para queimar.')

  motivos.unshift(fim.porque)
  motivos.unshift(`${mp} MP com lente de ${lente.mm} permite "${a.objetivo.toLowerCase()}" até cerca de ${Math.floor(alcance)} m.`)
  if (!atende) avisos.push(`Nenhuma combinação fixa cobre ${a.distancia} m para este objetivo. Aproxime a câmera, use lente varifocal com mais zoom ou acrescente um segundo ponto.`)
  if (placa) avisos.push('Placa exige câmera dedicada, ângulo de até 30° com o veículo e obturador rápido. Teste de dia e de noite antes de prometer.')
  if (a.uso === 'Estacionamento' || a.uso === 'Indústria ou galpão') avisos.push('Área ampla: uma PTZ pode complementar as fixas, mas não substitui, porque só olha para um lado por vez.')
  if (!interno) avisos.push('Instale protetor contra surto, por causa de raio e oscilação de energia.')
  if (a.uso === 'Condomínio' || a.uso === 'Escola ou clínica' || a.uso === 'Comércio ou loja') avisos.push('LGPD: avise com placa que há gravação e limite quem acessa as imagens.')
  if (a.uso === 'Residência') avisos.push('Não aponte a câmera para o quintal ou a janela do vizinho.')
  if (a.audio) avisos.push('Gravar áudio é mais sensível que imagem. Confirme com o cliente por escrito.')

  return { nome: `${formato} ${mp} MP, lente ${lente.mm}`, tecnologia, formato, mp, lente: lente.mm, alcance, atende, requisitos: [...new Set(requisitos)], motivos, avisos }
}
