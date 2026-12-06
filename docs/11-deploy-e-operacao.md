# 11. Deploy e operação

## Publicação e atualização

1. **Proxy:** o Worker existente é `financas-proxy` e já está ativo em produção. Para atualizar, autentique o Wrangler com Cloudflare API token limitado à conta e ao Worker existente, com permissão **Workers Editor**; então execute `pnpm --filter @financas/proxy deploy`. Para alterar configuração protegida, use `wrangler secret put` com `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS` (IDs separados por vírgula) e `FINANCE_OWNER_USER_ID` (UUID exibido em **Conexões → Identificação da conta**). A origem HTTPS e os dados públicos do Supabase ficam no `wrangler.toml`. O Worker valida a sessão Supabase e limita o acesso ao UUID configurado. Criar um Worker novo exige permissão maior no produto Workers; atualizações do Worker existente não precisam disso.
2. **Web:** o workflow da branch `main` executa a CI e, se ela passar, publica `apps/web/dist` no GitHub Pages. O build usa `/meu-financeiro/` como `base` do Vite; o endereço será `https://gestaofibrn-cmd.github.io/meu-financeiro/`.
3. **iPhone/iPad:** abrir a URL no Safari → Compartilhar → Adicionar à Tela de Início. Entrar pelo link de e-mail usando a mesma conta dos outros aparelhos. Em **Conexões**, informar a URL do Worker e sincronizar.

## Rotina

- Mensal: backup (exportar `.json`).
- Anual (≈ 11 meses após autorizar): renovar o consentimento no Pluggy Dashboard (ver `04-integracao-pluggy.md`) e atualizar `ITEM_IDS` se mudou.
- Ao trocar de aparelho: entrar com o mesmo e-mail. O snapshot e as atualizações financeiras são compartilhados pela nuvem; informe a URL do Worker em **Conexões** para usar MeuPluggy.
- Atualizações do app: service worker com “Nova versão disponível, atualizar”.

## Variáveis e arquivos

`apps/proxy/.dev.vars.example`, `apps/web/.env.example`, `.gitignore` cobrindo segredos. Nenhuma credencial real versionada. Em produção, configure os secrets diretamente no Cloudflare.

## Custos esperados

Cloudflare Workers/Pages e GitHub Pages: plano gratuito costuma bastar para uso individual (verificar limites atuais). MeuPluggy: gratuito para uso pessoal.

## Plano de contingência

- Pluggy fora do ar: o app mantém acessível o último snapshot salvo no Supabase e mostra o horário da última sincronização; novas consultas ficam pendentes até o proxy voltar.
- Sessão suspeita: encerrar a sessão Supabase e solicitar um novo link de acesso.
- Client Secret perdido: gerar outro no Dashboard e atualizar o secret do Worker.
