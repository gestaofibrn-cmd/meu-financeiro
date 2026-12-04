# 8. Segurança e privacidade

## Princípios
Somente leitura; mínimo de dados fora do aparelho; nenhum segredo no cliente; nenhuma telemetria de terceiros.

## Segredos
- `CLIENT_ID`, `CLIENT_SECRET`, `ITEM_IDS`, `APP_TOKEN`: apenas como secrets do Worker. `.env.example` sem valores reais. `.gitignore` cobre `.dev.vars`, `.env*`.
- Se algum segredo vazar: gerar novo Client Secret no Dashboard, trocar `APP_TOKEN`, revogar o item no Meu Pluggy se necessário.
- Nunca colar segredos em prompts do GPT; usar placeholders.

## Proxy
- Bearer com comparação em tempo constante; CORS restrito; rate limit; sem logs de corpo de resposta; sem persistência; HTTPS only; headers `Cache-Control: no-store`.
- Content-Security-Policy no PWA: `default-src 'self'; connect-src 'self' https://<worker>; img-src 'self' data: blob:`.

## Dados no aparelho
- IndexedDB; opção de **criptografia em repouso** (AES-GCM via WebCrypto, chave derivada de PIN com PBKDF2/Argon2-WASM; chave em memória enquanto desbloqueado).
- Bloqueio: passkey (WebAuthn, `userVerification: required`) ou PIN; bloqueia ao ir para segundo plano por > 1 min (configurável).
- Modo privacidade (ocultar valores) e captura de tela: aviso informativo (iOS não permite bloquear em PWA).
- “Apagar tudo” remove IndexedDB, caches e service worker.

## Backup
- Exportação `.json` com `schemaVersion`; opção de criptografar com senha (AES-GCM). Nunca incluir segredos do proxy no backup.

## LGPD (uso próprio)
Os dados são do próprio titular e ficam no aparelho dele; ainda assim: finalidade clara, minimização, direito de apagar a qualquer momento, nenhuma transferência a terceiros além da Pluggy (consentimento já dado pelo titular).

## Ameaças e mitigação
| Ameaça | Mitigação |
|---|---|
| Aparelho perdido/desbloqueado | Bloqueio do app + criptografia local |
| Vazamento do token do app | Token longo aleatório; rotação; rate limit; CORS |
| XSS | React sem `dangerouslySetInnerHTML`, CSP, sanitização de CSV/OFX importados |
| Importação maliciosa (CSV/OFX) | Limite de tamanho, validação Zod, nunca `eval` |
| Dependência comprometida | Versões fixas, lockfile, `pnpm audit`, poucas dependências |
| Perda de dados no iOS | Backup/export + lembrete mensal |
| Consentimento vencido | Alertas 30/7/1 dia + passo a passo |
