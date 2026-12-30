# Balcão: guia para agentes

Central de chamados: `api/` (Express, Prisma e worker de triagem) e `web/` (React e Vite). Este arquivo é o índice; o detalhe fica em `docs/`.

## Comandos (na raiz)

| Para | Rode |
|---|---|
| Subir ou recarregar esta cópia | `npm run up` |
| Derrubar esta cópia | `npm run down` |
| Derrubar e apagar banco e anexos | `npm run down -- --purge` |
| Rodar todos os gates | `npm run gates` |
| Rodar só algumas regras | `npm run gates -- G1 G2` |
| Provar que a API não mudou (com a cópia no ar) | `npm run contract` |

- `npm run up` instala, migra, roda a seed, ativa o hook e informa endereços, banco e pasta de anexos. Pode ser repetido.
- Cada cópia (clone ou worktree) tem portas, banco, anexos e worker próprios. Porta ocupada nunca é motivo para matar processo: o `up` acha outra.
- API, worker e front recarregam sozinhos quando o código muda. Mudou dependência, `schema.prisma` ou `.env`? Rode `npm run up`.

## Antes de dizer que terminou

1. `npm run gates` sem violação.
2. `npm run contract` passando, se você tocou em `api/`.

O hook de commit roda G1 e G2 no que está em stage. Não use `--no-verify`.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada

- `api/src/http/` fala só com serviços: nada de Prisma nem repositório (G4).
- `api/src/services/` não conhece Express, Multer nem `api/src/http/`, nem por tipo (G6). Erro de regra é `AppError`, de `api/src/services/errors.ts`.
- Em `api/src/`, `@prisma/client` só entra em `repositories/` (G11); `openai` só em `api/src/integrations/` (G7).
- Variável de ambiente só em `api/src/config/` e `web/src/config/` (G5). Endereço fixo, em lugar nenhum (G12).
- `any` é proibido, até em teste (G2): descreva o tipo ou use `unknown` e confira antes de usar.
- `web/` não importa nada de `api/`, nem tipo (G8). Sem import circular (G9) nem código sem uso (G10).
- Quem liga repositório a serviço é `api/src/main.ts`.

Violação se corrige no código: comentário de supressão não tem efeito e também é acusado.

## Onde está o detalhe

- `docs/ambiente.md`: isolamento das cópias, `.env`, logs, testes de integração e problemas comuns.
- `docs/gates.md`: ferramenta de cada regra, regras próprias e como mudar um gate.
- `docs/arquitetura.md`: camadas, fluxo de uma requisição e onde pôr código novo.
- `docs/incidentes.md`: erros de agentes e a mudança que impede cada um. Errou de um jeito que o harness não pegou? Registre lá.
