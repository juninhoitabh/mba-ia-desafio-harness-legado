# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express e Prisma e o worker de triagem.
- `web/`: front em React e Vite.
- `blackbox/`: testes caixa-preta da API.
- `kit-gates/`: violações que testam os gates.

## Como rodar

Pré-requisitos: Linux ou macOS, Git, Docker com `docker compose` no ar e Node.js LTS (22.13 ou mais novo na linha 22, ou 24).

Na raiz de um clone limpo:

```bash
npm run up
```

O comando instala as dependências, sobe um Postgres próprio, aplica as migrations e a seed, ativa o hook de commit e deixa API, worker e front no ar. No fim, informa o que é desta cópia:

```
  Front    http://localhost:20109
  API      http://localhost:20108
  Banco    balcao_minha_pasta_7db8f163 em 127.0.0.1:20107 (postgresql://...)
  Anexos   /caminho/da/copia/.balcao/uploads
  Logs     /caminho/da/copia/.balcao/logs
```

Abra o endereço do front. As portas mudam de uma cópia para outra.

| Para | Rode na raiz |
|---|---|
| Subir, ou subir de novo sem derrubar | `npm run up` |
| Derrubar esta cópia, guardando banco e anexos | `npm run down` |
| Derrubar e apagar banco e anexos | `npm run down -- --purge` |
| Rodar os gates | `npm run gates` |
| Rodar a caixa-preta contra esta cópia | `npm run contract` |

Para trabalhar em duas cópias ao mesmo tempo, crie uma worktree e suba nela também:

```bash
git worktree add ../copia-b
cd ../copia-b
npm run up
```

A IA roda em modo fake, sem chave. Problemas comuns, `.env` e testes de integração estão em [docs/ambiente.md](docs/ambiente.md).

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

`npm run gates` roda todas as verificações, mesmo quando uma falha, e termina com uma linha por violação, com o ID e o arquivo. Um hook roda G1 e G2 antes de cada commit; a configuração dele é `.githooks/pre-commit`.

| ID | Regra | Ferramenta |
|---|---|---|
| G1 | Zero erro de tipo em `api/` e `web/` | TypeScript |
| G2 | Lint sem erro nem aviso | ESLint |
| G3 | Testes unitários da API passam | Vitest |
| G4 | `api/src/http/` não importa Prisma nem repositório | dependency-cruiser e ESLint, regra local |
| G5 | `process.env` e `import.meta.env` só nas pastas `config/` | ESLint, regra local |
| G6 | `api/src/services/` não importa Express, Multer nem `api/src/http/` | dependency-cruiser e ESLint, regra local |
| G7 | `openai` só em `api/src/integrations/` | dependency-cruiser e ESLint, regra local |
| G8 | `web/` não importa arquivos de `api/` | dependency-cruiser e ESLint, regra local |
| G9 | Nenhum import circular | dependency-cruiser |
| G10 | Nenhum arquivo, export, tipo ou dependência sem uso | Knip |
| G11 (própria) | `@prisma/client` só em `api/src/repositories/` | dependency-cruiser |
| G12 (própria) | Nenhum endereço fixo em `api/src/` e `web/src/` | ESLint, regra local |

Para ver as regras próprias falharem, com o `git status` limpo e depois de `npm run up`:

```bash
bash kit-gates/verificar.sh . "npm run gates" G11
bash kit-gates/verificar.sh . "npm run gates" G12
```

O kit planta o exemplo de `kit-gates/violacoes/`, roda os gates, confere a linha e desfaz. A motivação de cada regra está em [docs/gates.md](docs/gates.md).

## Decisões

**Isolamento das cópias.** Cada cópia tem um projeto do Docker Compose com o próprio Postgres, e não uma base num Postgres comum: assim, derrubar uma não exige saber se outra ainda usa o servidor. Custa um contêiner a mais por cópia. O nome vem da pasta e de um hash do caminho; as portas são procuradas entre 20000 e 29999 a partir de um ponto próprio da cópia. Anexos, logs e estado ficam em `.balcao/`, dentro dela.

**Sem endereço padrão.** CORS, URL da API, porta e pasta de anexos vêm só do `.env` que a subida grava. Com um padrão no código, uma cópia mal configurada falaria com a outra sem ninguém perceber; agora ela para com erro.

**Seed repetível.** Contas são achadas por e-mail e chamados por um ID fixo. O que já existe não é alterado.

**Correção das violações.** A API responde como antes: a caixa-preta original passa inteira, e 68 respostas de casos que ela não cobre saíram iguais às do código original.

- G4 e G6: `api/src/main.ts` cria repositórios e serviços e os entrega às rotas. O erro de regra saiu do `http/` para `api/src/services/errors.ts`, e o upload recebe usuário e arquivo em vez da requisição.
- G5: toda variável passa por `api/src/config/env.ts` ou `web/src/config/env.ts`.
- G7: a rota de sugestão tinha uma cópia da chamada à OpenAI; agora usa o cliente que já existia em `integrations/`. Dos dois textos de prompt, ficou o do cliente.
- G8: o front declara os próprios tipos.
- G9: a função que formata a referência do chamado foi para o serviço de notificação, o que desfez o ciclo entre os serviços de chamado e de notificação.
- G10: saíram `lodash`, `axios`, `legacy-sla.ts` e os exports sem uso.
- G2: os `any` viraram tipos. Nos testes, mudaram imports e tipos; entradas e resultados esperados são os mesmos.

**Documentação para agentes.** O `CLAUDE.md` antigo citava pastas e comandos inexistentes e mandava usar `any` e `kill -9`. Agora ele só aponta para o [AGENTS.md](AGENTS.md), um índice curto, e o detalhe fica em `docs/`. O que dava para verificar virou gate em vez de instrução.

## Registro de incidentes

Os erros reais dos agentes neste trabalho, e a mudança que impede cada um, estão em [docs/incidentes.md](docs/incidentes.md).
