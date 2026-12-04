# Finanças

Aplicativo pessoal de finanças em português do Brasil. A Fase 2 adiciona sincronização do MeuPluggy pelo proxy; os dados financeiros continuam guardados localmente no aparelho.

## Estado atual

**Fases 1 e 2 — Núcleo local e conexão MeuPluggy.** Inclui armazenamento local Dexie, contas e lançamentos, categorias editáveis, painel mensal, demonstração, importação CSV/JSON e um Cloudflare Worker que consulta até cinco itens MeuPluggy. Credenciais Pluggy ficam somente no Worker; proxy e token do app são configurados na área **Conexões**.

Saldos de cartões conectados representam faturas em aberto: são exibidos como valores devidos e descontados do saldo líquido das contas.

## Requisitos

- Node.js 22.12 ou superior
- pnpm 11.25 ou superior

## Executar localmente

```sh
pnpm install
pnpm dev
```

O Vite exibe o endereço local no terminal. Os dados ficam no armazenamento do navegador e continuam disponíveis offline depois que o app for carregado.

### Proxy de desenvolvimento

1. Copie `apps/proxy/.dev.vars.example` para `apps/proxy/.dev.vars` e preencha `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS` e `APP_TOKEN` com os valores da sua aplicação MeuPluggy. Não compartilhe nem versione esse arquivo.
2. Em um terminal, rode `pnpm --filter @financas/proxy dev` (endereço local padrão `http://localhost:8787`).
3. No app, abra **Conexões**, informe esse endereço e o mesmo `APP_TOKEN`. Para uso local, HTTP é aceito apenas em `localhost`.
4. Em desenvolvimento, `ALLOWED_ORIGIN` deve corresponder à origem exata exibida pelo Vite. No iPhone/iPad, ajuste essa variável para a origem usada no Safari.

Para publicar o Worker, configure `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS` e `APP_TOKEN` como segredos do Cloudflare e ajuste `ALLOWED_ORIGIN` para o domínio HTTPS do app. O comando `pnpm --filter @financas/proxy deploy` publica o proxy. O passo a passo está em [docs/11-deploy-e-operacao.md](docs/11-deploy-e-operacao.md).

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
4. Abra-o uma vez com internet para guardar os arquivos. Em **Conexões**, informe a URL HTTPS do Worker e o token do app. Cada aparelho guarda sua própria cópia local; esta fase ainda não sincroniza os dados entre aparelhos.

## Privacidade

Arquivos importados e lançamentos ficam no navegador. Ao ativar o MeuPluggy, o Worker recebe os IDs dos itens e busca dados bancários; o navegador recebe somente o resultado financeiro, nunca o Client Secret nem a API key da Pluggy. A demonstração precisa ser encerrada antes de conectar ou importar dados reais.
