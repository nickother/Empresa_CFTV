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
const browser = await pw.chromium.launch()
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
await p.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Calculadora de HD' }).click()
await p.getByText('HD comercial sugerido').waitFor()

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
