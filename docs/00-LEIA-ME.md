# Pacote de planejamento: Gestão Financeira Pessoal (PWA + MeuPluggy)

Este pacote contém tudo que um assistente de código (ChatGPT com projeto/arquivos, Codex, ou similar) precisa para construir, fase por fase, um app completo de finanças pessoais com Open Finance via **MeuPluggy**, instalável no iPhone e no iPad como PWA.

## Conteúdo
| Arquivo | Para quê |
|---|---|
| `AGENTS.md` | Regras permanentes para o agente de código (copie para a raiz do repositório) |
| `01-visao-e-escopo.md` | Objetivo, princípios, escopo por versão, o que NÃO fazer |
| `02-funcionalidades.md` | Catálogo completo de funcionalidades com IDs, prioridade e critérios de aceite |
| `03-arquitetura.md` | Stack, camadas, decisões e limitações do iOS/PWA |
| `04-integracao-pluggy.md` | Fluxo MeuPluggy, contrato do proxy, mapeamento de campos, sync, erros |
| `05-modelo-de-dados.md` | Entidades, campos, índices e migrações |
| `06-regras-de-negocio.md` | Cálculos e regras (categorização, transferências, cartão, orçamento, metas…) |
| `07-telas-e-ux.md` | Navegação, telas, componentes, estados, iPhone vs iPad |
| `08-seguranca-e-privacidade.md` | Segredos, criptografia, LGPD, ameaças |
| `09-plano-de-implementacao.md` | Fases, tarefas e definição de pronto |
| `10-testes-e-qualidade.md` | Estratégia de testes e dados de teste |
| `11-deploy-e-operacao.md` | Publicação, segredos, renovação do consentimento |
| `prompts/` | Prompt mestre + um prompt por fase (cole um de cada vez) |
| `referencia/prototipo/` | Protótipo funcional já feito (dashboard + PWA + Worker). Serve de referência visual e de lógica, não de base obrigatória |

## Antes de começar (você faz, o agente não consegue)
1. Criar conta em **meu.pluggy.ai** e conectar seus bancos (cada banco é autorizado separadamente).
2. Criar conta no **Pluggy Dashboard** (mesmo login), criar uma Application, conectar com o conector **MeuPluggy** e anotar: `Client ID`, `Client Secret` (aparece uma única vez), `itemId`.
3. Criar conta no **GitHub** e na **Cloudflare** (planos gratuitos bastam).
4. Ter um Mac ou PC com Node 20+ (ou usar o ambiente do próprio agente).

## Como usar com o GPT
**Opção A, ChatGPT (projeto):** crie um Projeto, envie todos os arquivos deste pacote, cole `prompts/00-prompt-mestre.md` nas instruções do projeto e depois envie `prompts/fase-1-*.md`. Só avance quando a fase estiver aprovada nos critérios de aceite.
**Opção B, Codex/agente com repositório:** crie o repositório, coloque `AGENTS.md` na raiz e esta pasta em `docs/`, e peça a execução de uma fase por vez usando os prompts.

## Regras de ouro
- Uma fase por vez. Rodar testes e abrir o app antes de seguir.
- Nunca colocar Client Secret no front-end, no repositório ou em prompts.
- Quando um detalhe da API da Pluggy divergir deste pacote, **vale a documentação atual** (`https://docs.pluggy.ai/llms.txt`, OpenAPI em `https://docs.pluggy.ai/openapi/pluggy-api.json`); registre a divergência em `docs/DECISOES.md`.
- Dados reais só em produção; durante o desenvolvimento use o conector Sandbox da Pluggy ou dados fictícios.
