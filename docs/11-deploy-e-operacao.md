# 11. Deploy e operação

## Primeira publicação

1. **Proxy:** execute `pnpm --filter @financas/proxy exec wrangler login` e depois `pnpm --filter @financas/proxy deploy`. Configure pelo painel Cloudflare ou via `wrangler secret put` os segredos `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS` (IDs separados por vírgula) e `APP_TOKEN` (token aleatório com pelo menos 24 caracteres). Defina `ALLOWED_ORIGIN` para a origem HTTPS exata do app.
2. **Web:** o workflow da branch `main` executa a CI e, se ela passar, publica `apps/web/dist` no GitHub Pages. O build usa `/meu-financeiro/` como `base` do Vite; o endereço será `https://gestaofibrn-cmd.github.io/meu-financeiro/`.
3. **iPhone/iPad:** abrir a URL no Safari → Compartilhar → Adicionar à Tela de Início. Abrir pelo ícone; em **Conexões** informar URL do proxy e token do app; sincronizar. Configure cada aparelho separadamente.

## Rotina

- Mensal: backup (exportar `.json`).
- Anual (≈ 11 meses após autorizar): renovar o consentimento no Pluggy Dashboard (ver `04-integracao-pluggy.md`) e atualizar `ITEM_IDS` se mudou.
- Ao trocar de aparelho: restaurar backup e informar proxy/token de novo. Os dados deste projeto ainda não são sincronizados entre aparelhos.
- Atualizações do app: service worker com “Nova versão disponível, atualizar”.

## Variáveis e arquivos

`apps/proxy/.dev.vars.example`, `apps/web/.env.example`, `.gitignore` cobrindo segredos. Nenhuma credencial real versionada.

## Custos esperados

Cloudflare Workers/Pages e GitHub Pages: plano gratuito costuma bastar para uso individual (verificar limites atuais). MeuPluggy: gratuito para uso pessoal.

## Plano de contingência

- Pluggy fora do ar: o app continua funcionando com dados locais; mostrar “última atualização”.
- Token do app vazado: rotacionar `APP_TOKEN` e reconfigurar o app.
- Client Secret perdido: gerar outro no Dashboard e atualizar o secret do Worker.
