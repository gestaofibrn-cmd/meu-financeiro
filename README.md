# Finanças

Aplicativo pessoal de finanças em português do Brasil. O app usa login por link de e-mail e sincroniza os dados financeiros entre aparelhos pelo Supabase. A integração MeuPluggy consulta as instituições por um Cloudflare Worker.

## Estado atual

**Núcleo financeiro, acesso e conexão MeuPluggy.** Inclui contas e lançamentos, categorias editáveis, painel mensal, demonstração, importação CSV/JSON, login por link de e-mail e snapshot na nuvem com atualizações entre aparelhos. A área **Conexões** consulta até cinco itens MeuPluggy por um Cloudflare Worker. As credenciais Pluggy ficam somente no Worker; o app usa a sessão autenticada para autorizar a consulta.

Saldos de cartões conectados representam faturas em aberto: são exibidos como valores devidos e descontados do saldo líquido das contas.

## Requisitos

- Node.js 22.12 ou superior
- pnpm 11.25 ou superior

## Executar localmente

```sh
pnpm install
pnpm dev
```

O Vite exibe o endereço local no terminal. A cópia persistente e sincronizada dos dados fica no Supabase; mantenha conexão com a internet para salvar alterações e receber atualizações em outros aparelhos.

### Proxy de desenvolvimento

1. Copie `apps/proxy/.dev.vars.example` para `apps/proxy/.dev.vars` e preencha `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS` e `FINANCE_OWNER_USER_ID`. Use o UUID exibido em **Conexões → Identificação da conta**. Não compartilhe nem versione esse arquivo.
2. Em um terminal, rode `pnpm --filter @financas/proxy dev` (endereço local padrão `http://localhost:8787`).
3. No app, abra **Conexões** e informe esse endereço. O app autoriza a consulta com a sessão autenticada; não é necessário criar token por aparelho.
4. Em desenvolvimento, `ALLOWED_ORIGIN` deve corresponder à origem exata exibida pelo Vite. No iPhone/iPad, ajuste essa variável para a origem usada no Safari.

O Worker `https://financas-proxy.gestaofibrn.workers.dev` já está publicado em produção. Na última conferência, em 06/12/2026, estava ativo e sem erros registrados nas últimas 24 horas. Para atualizar código ou secrets, consulte [docs/11-deploy-e-operacao.md](docs/11-deploy-e-operacao.md).

### Acesso e sincronização entre aparelhos

Entre com o link enviado ao seu e-mail. A tabela `finance_snapshots` do Supabase guarda os dados por usuário, com acesso limitado pelas políticas RLS. Use o mesmo e-mail em cada aparelho. A sessão fica no navegador; mantenha conexão com a internet para salvar alterações e receber atualizações. No primeiro acesso, o app oferece importar a cópia antiga do aparelho.

### Site público no GitHub Pages

O build de publicação usa o caminho `/meu-financeiro/` do repositório. Depois que **Settings → Pages → Source** estiver como **GitHub Actions**, cada envio aprovado à branch `main` publica o site em <https://gestaofibrn-cmd.github.io/meu-financeiro/> após a CI passar. O app é público; a sincronização bancária só funciona depois que o proxy for publicado e configurado.

## Verificações

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @financas/web test:e2e
```

## Usar no iPhone e iPad

1. Inicie o app no computador e conecte o iPhone ou iPad à mesma rede Wi-Fi.
2. Abra no Safari o endereço de rede local informado pelo Vite. Se o endereço não estiver acessível na rede, inicie o servidor com `pnpm --filter @financas/web dev -- --host 0.0.0.0`.
3. No Safari, use **Compartilhar → Adicionar à Tela de Início** para instalar o app.
4. Abra o site e entre com o mesmo e-mail usado nos demais aparelhos. Os dados vêm da nuvem. Em **Conexões**, informe a URL HTTPS do Worker para ativar a consulta MeuPluggy.

## Privacidade

Contas, lançamentos e configurações financeiras ficam no snapshot protegido do Supabase. Ao ativar o MeuPluggy, o Worker recebe os IDs dos itens e busca dados bancários; o navegador recebe somente os campos usados pelo app, nunca o Client Secret nem a API key da Pluggy. A demonstração precisa ser encerrada antes de conectar ou importar dados reais.
