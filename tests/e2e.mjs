// Testa o site gerado em docs/ no navegador. Uso: npm run build && npm test
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'

const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright') }
const url = pathToFileURL('docs/index.html').href
const shots = process.env.SHOTS
const browser = await pw.chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const errors = []

async function open(width, height = 900) {
  const page = await browser.newPage({ viewport: { width, height }, acceptDownloads: true })
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.locator('tbody tr').first().waitFor()
  return page
}
const shown = page => page.getByText(/^Exibindo/).textContent()

const p = await open(1440)
if (shots) await p.screenshot({ path: `${shots}/desktop.png` })
assert.equal(await shown(p), 'Exibindo 1-10 de 23')
await p.getByRole('button', { name: '3', exact: true }).click()
assert.equal(await shown(p), 'Exibindo 21-23 de 23')
await p.getByRole('button', { name: /Aprovados/ }).click()
assert.match(await shown(p), /^Exibindo 1-/)
await p.getByPlaceholder('Buscar').fill('zzzz')
assert.equal(await shown(p), 'Exibindo 0-0 de 0')
await p.getByRole('button', { name: 'Limpar filtros' }).click()
await p.getByPlaceholder('Buscar').fill('marcia')
assert.notEqual(await shown(p), 'Exibindo 0-0 de 0', 'busca sem acento deve achar Márcia')
await p.getByPlaceholder('Buscar').fill('')

// seleção, edição, exclusão e desfazer
await p.locator('tbody input[type=checkbox]').first().check()
await p.getByRole('toolbar').getByRole('button', { name: 'Excluir' }).click()
await p.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click()
assert.equal(await shown(p), 'Exibindo 1-10 de 22')
await p.getByRole('button', { name: 'Desfazer' }).click()
assert.equal(await shown(p), 'Exibindo 1-10 de 23')

// adicionar com validação e calculadora de preço
await p.getByRole('button', { name: 'Adicionar' }).click()
await p.getByRole('button', { name: 'Salvar' }).click()
await p.getByRole('alert').waitFor()
await p.getByLabel('Cliente *').fill('Teste Automático')
await p.getByLabel('Serviço *').fill('4 câmeras')
await p.getByRole('button', { name: 'Usar preço sugerido' }).click()
await p.getByRole('button', { name: 'Salvar' }).click()
assert.equal(await shown(p), 'Exibindo 1-10 de 24')

// aprovar gera OS e parcelas; proposta abre
await p.getByRole('button', { name: 'Ações de Teste Automático' }).click()
await p.getByRole('button', { name: 'Aprovar e gerar OS' }).click()
await p.getByRole('button', { name: 'Ações de Teste Automático' }).click()
await p.getByRole('button', { name: 'Gerar proposta' }).last().click()
await p.getByRole('dialog').getByText('Total').waitFor()
await p.keyboard.press('Escape')

const download = p.waitForEvent('download')
await p.getByRole('button', { name: 'Exportar' }).click()
const csv = await (await download).path()
await p.locator('input[type=file]').setInputFiles({ name: 'o.csv', mimeType: 'text/csv', buffer: require('node:fs').readFileSync(csv) })
await p.getByText('Exibindo 1-10 de 48').waitFor()

for (const [name, total] of [['Ordens de serviço', 19], ['Chamados', 16], ['Manutenções', 14], ['Recebimentos', 28]]) {
  await p.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name }).click()
  await p.getByText(`Exibindo 1-10 de ${total}`).waitFor()
}
if (shots) await p.screenshot({ path: `${shots}/recebimentos.png` })
await p.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Câmera e HD' }).click()
await p.getByText('HD comercial sugerido').waitFor()

// sugestão de câmera muda com as respostas, alimenta o HD e vira orçamento
const sugestao = p.getByTestId('sugestao')
assert.equal(await sugestao.textContent(), 'Dome 4 MP, lente 2,8 mm')
const finalidade = p.getByLabel('Para que é a utilização')
await finalidade.selectOption('Área externa ou perímetro')
assert.match(await sugestao.textContent(), /^Bullet/)
await p.getByText(/Visão noturna com infravermelho de ao menos 13 m/).waitFor()
// toda finalidade indica um modelo Intelbras; placa só com câmera LPR
for (const nome of await finalidade.locator('option').allTextContents()) {
  await finalidade.selectOption(nome)
  assert.match(await p.getByTestId('modelo').textContent(), nome === 'Ler placa de veículo' ? /^Intelbras VIP \d+ LPR/ : /^Intelbras /, nome)
}
await finalidade.selectOption('Monitorar o caixa')

// campo livre: sem chave, leitura por palavras-chave
const texto = p.getByLabel('Explique a finalidade')
await texto.fill('Quero vigiar o muro dos fundos, área externa e escuro, uns 12 metros')
await p.getByRole('button', { name: 'Analisar finalidade' }).click()
await p.getByText('Análise por palavras-chave').waitFor()
assert.equal(await finalidade.inputValue(), 'Área externa ou perímetro')
assert.equal(await p.getByLabel('Distância (m)').inputValue(), '12')
assert.equal(await p.getByLabel('Como é à noite').inputValue(), 'Escuro total')

// com chave: a chamada à API é simulada, sem rede nem custo
let pedido, status = 200
await p.route('https://generativelanguage.googleapis.com/**', async route => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
  pedido = route.request().postDataJSON()
  const saida = { finalidade: 'Monitorar o caixa', local: 'Interno', objetivo: 'Ler notas e detalhes nas mãos', noite: 'Há alguma luz à noite', infra: 'Cabo de rede novo (IP com PoE)', distancia: 2, quantidade: 2, audio: false, alertas: false, ouvido: 'fala simulada', analise: 'Análise simulada.', cuidados: ['Ponto simulado.'] }
  const corpo = status === 200
    ? { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(saida) }] } }] }
    : { error: { code: status, message: 'API key not valid' } }
  await route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })
})
await p.getByText('Ligar a IA').click()
await p.getByLabel('Chave da API do Gemini (Google)').fill('chave-de-teste')
await p.getByRole('button', { name: 'Analisar com IA' }).click()
await p.getByText('Análise simulada.').waitFor()
assert.equal(pedido.generationConfig.responseMimeType, 'application/json')
assert.equal(await finalidade.inputValue(), 'Monitorar o caixa')
assert.equal(await p.getByLabel('Quantidade').inputValue(), '2')
assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes('chave-de-teste')), false, 'a chave não pode ir para o localStorage')
status = 400
const antes = errors.length
await p.getByRole('button', { name: 'Analisar com IA' }).click()
await p.getByText(/Chave de API recusada/).waitFor()
errors.splice(antes) // o navegador registra o erro simulado no console
await finalidade.selectOption('Monitorar o caixa')

// áudio gravado vai para a IA como WAV (microfone simulado pelo navegador)
status = 200
await texto.fill('')
await p.getByRole('button', { name: 'Gravar áudio' }).click()
await p.waitForTimeout(1500)
await p.getByRole('button', { name: /Parar/ }).click()
await p.getByLabel('Ouvir o áudio').waitFor()
await p.getByRole('button', { name: 'Analisar com IA' }).click()
await p.getByText('No áudio, entendi').waitFor()
const parte = pedido.contents[0].parts[0].inlineData
assert.equal(parte.mimeType, 'audio/wav')
assert.equal(Buffer.from(parte.data, 'base64').subarray(0, 4).toString(), 'RIFF')
await p.getByRole('button', { name: 'Remover áudio' }).click()
assert.equal(await p.getByLabel('Ouvir o áudio').count(), 0)
// arquivo anexado também é convertido
await p.getByTestId('arquivo-audio').setInputFiles({ name: 'a.wav', mimeType: 'audio/wav', buffer: Buffer.from(parte.data, 'base64') })
await p.getByLabel('Ouvir o áudio').waitFor()
await p.getByRole('button', { name: 'Remover áudio' }).click()
await p.getByLabel('Chave da API do Gemini (Google)').fill('')
await p.getByLabel('Alerta de pessoa ou veículo').check()
await p.getByLabel('O que precisa enxergar').selectOption('Identificar um desconhecido')
await p.getByLabel('Distância (m)').fill('100')
await p.getByTestId('ressalvas').waitFor()
await p.getByLabel('Distância (m)').fill('8')
await p.getByText('Atende ao caso', { exact: true }).waitFor()
await p.getByLabel('Infraestrutura').selectOption('Só há Wi-Fi')
await p.getByText(/· IP Wi-Fi/).waitFor()
assert.equal(await p.getByText(/switch PoE/).count(), 0, 'Wi-Fi não usa switch PoE')
await p.getByLabel('Quantidade').fill('6')
assert.equal(await p.getByLabel('Câmeras', { exact: true }).inputValue(), '6')
const modelo = p.getByTestId('modelo')
assert.match(await modelo.textContent(), /^Intelbras /)
// linha completa: busca e escolha manual
await p.getByText('Linha completa Intelbras').click()
assert.equal(await p.getByTestId('total-linha').textContent(), '300 câmeras')
await p.getByLabel('Buscar modelo').fill('VIP 93200')
await p.getByRole('button', { name: 'Usar esta' }).last().click()
assert.match(await modelo.textContent(), /VIP 93200/)
assert.ok((await p.getByTestId('ressalvas').textContent()).length > 0)
await p.getByLabel('Buscar modelo').fill('VIP 1230 D G5')
await p.getByRole('button', { name: 'Usar esta' }).last().click()
await p.getByLabel('Custo por unidade (R$)').fill('200')
if (shots) await p.screenshot({ path: `${shots}/camera.png`, fullPage: true })
await p.getByRole('button', { name: 'Criar orçamento' }).click()
assert.equal(await p.getByRole('dialog').getByLabel('Serviço *').inputValue(), '6 × Intelbras VIP 1230 D G5 (monitorar o caixa)')
assert.equal(await p.getByRole('dialog').getByLabel('Custo dos equipamentos (R$)').inputValue(), '1200')
await p.keyboard.press('Escape')

for (const width of [768, 360]) {
  const m = await open(width, 800)
  for (const hash of ['orcamentos', 'ordens', 'chamados', 'manutencoes', 'recebimentos', 'calculadora']) {
    await m.goto(`${url}#${hash}`)
    await m.waitForTimeout(500)
    const extra = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    assert.ok(extra <= 0, `rolagem lateral em ${hash} a ${width}px: ${extra}px`)
  }
  await m.goto(`${url}#orcamentos`)
  await m.getByRole('button', { name: 'Abrir menu' }).click()
  await m.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Ordens de serviço' }).click()
  await m.locator('tbody tr').first().waitFor()
  if (shots) await m.screenshot({ path: `${shots}/w${width}.png` })
}

// dados corrompidos mostram erro com saída
const e = await open(1280)
await e.evaluate(() => localStorage.setItem('obracerta-v1', '{'))
await e.reload()
await e.getByRole('button', { name: 'Restaurar dados de exemplo' }).click()
await e.locator('tbody tr').first().waitFor()

assert.deepEqual(errors, [])
await browser.close()
console.log('ok: todos os testes passaram')
