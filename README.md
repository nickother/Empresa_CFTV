# Empresa_CFTV

## Obra Certa (MVP de amostra)

Sistema web de gestão para instaladores de CFTV. Nome provisório. **Todos os dados são fictícios.**

| Tela | Dor que atende |
|---|---|
| Orçamentos | Custo invisível: horas, deslocamento, desgaste e imposto. Proposta separa equipamento de mão de obra |
| Câmera e HD | Sugere tipo, resolução e lente conforme o uso, vira orçamento e calcula HD, banda e PoE |
| Ordens de serviço | Checklist, fotos e termo de garantia |
| Chamados | Separa garantia de visita cobrada |
| Manutenções | Próxima preventiva e HD sem gravar |
| Recebimentos | Parcelas atrasadas e lembrete pelo WhatsApp |

### Como usar
Abra `docs/index.html` no navegador. É um único arquivo e funciona sem servidor.

### Publicar no GitHub Pages
Em **Settings → Pages**: *Deploy from a branch*, branch `claude/mvp-cftv`, pasta `/docs`.
Em repositório privado, o Pages exige plano pago. No plano gratuito, torne o repositório público.

### Desenvolver
```bash
npm install
```
```bash
npm run dev
```
```bash
npm run build && npm test
```
O `build` gera `docs/index.html`. Faça commit dele junto com o código.

### Limites do MVP
- Os dados ficam só no navegador de quem usa. Não há login, servidor nem sincronização.
- O WhatsApp abre com a mensagem pronta e a pessoa escolhe o contato. Nada é enviado sozinho.
- Sem nota fiscal, cobrança Pix, monitoramento de câmeras ou IA.
- Não registre dados reais de clientes nem senhas de câmeras.

### Referências de ideias
Map-OS, LivreOS, cctv-siteplan, cctv-storage-calculator e Atlas CMMS. O código deste repositório é próprio.
