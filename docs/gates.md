# Gates

`npm run gates` roda todas as verificações em paralelo, sem parar na primeira falha, e termina com uma linha por violação: ID, arquivo e motivo. Sai com código 1 se houver violação. Se uma ferramenta falhar sem apontar violação, isso também vira uma linha.

| ID | Regra | Ferramenta |
|---|---|---|
| G1 | Zero erro de tipo em `api/` e `web/` | TypeScript (`tsc --noEmit`) |
| G2 | Lint sem erro nem aviso | ESLint com typescript-eslint |
| G3 | Testes unitários da API passam | Vitest |
| G4 | `api/src/http/` não importa Prisma nem repositório | dependency-cruiser e ESLint, regra local |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | ESLint, regra local |
| G6 | `api/src/services/` não importa Express, Multer nem `api/src/http/` | dependency-cruiser e ESLint, regra local |
| G7 | `openai` só em `api/src/integrations/` | dependency-cruiser e ESLint, regra local |
| G8 | `web/` não importa arquivos de `api/` | dependency-cruiser e ESLint, regra local |
| G9 | Nenhum import circular | dependency-cruiser |
| G10 | Nenhum arquivo, export, tipo ou dependência sem uso | Knip |
| G11 | `@prisma/client` só em `api/src/repositories/` | dependency-cruiser |
| G12 | Nenhum endereço fixo em `api/src/` e `web/src/` | ESLint, regra local |

Import que o dependency-cruiser não consegue seguir, como `require` guardado em variável ou caminho montado, é acusado pela regra local com o ID de cada regra de import que vale naquela pasta: não dá para saber qual delas ele fura. Use o caminho literal.

A configuração fica em `eslint.config.mjs`, `gates/eslint-rules.mjs`, `.dependency-cruiser.cjs`, `api/knip.json` e `web/knip.json`. Quem junta tudo é `scripts/gates.mjs`.

## Regras próprias

### G11: Prisma só nos repositórios

O worker abria uma conexão própria com o banco e montava as próprias consultas, fora de `api/src/repositories/`. Duas portas de entrada para o banco significam que uma mudança de esquema ou de configuração feita num lugar não chega ao outro. A G4 só protege o `http/`; a G11 fecha o resto.

### G12: nenhum endereço fixo

Era isto que impedia duas cópias juntas: o CORS só aceitava `http://localhost:5173`, o front chamava `http://localhost:4000` em três arquivos e os anexos iam para `/tmp/balcao/uploads`. O pior caso é silencioso: o front de uma cópia funciona, mas grava na API da outra. A regra acusa texto com endereço de rede local (`localhost`, `127.x.x.x`, `0.0.0.0`, `[::1]`) ou caminho em `/tmp`, inclusive em `config/`.

### Como ver cada uma falhar

Os exemplos ficam no formato do `kit-gates/`. Com o `git status` limpo, na raiz:

```bash
bash kit-gates/verificar.sh . "npm run gates" G11
bash kit-gates/verificar.sh . "npm run gates" G12
```

O kit planta a violação, roda os gates, confere a linha com ID e arquivo e desfaz tudo.

## Ao mudar um gate

Uma opção errada desliga uma regra sem aviso, e os gates continuam passando. Depois de mexer na configuração de uma ferramenta, com tudo commitado, rode o kit inteiro:

```bash
bash kit-gates/verificar.sh . "npm run gates"
```

Além das violações originais, ele traz formas disfarçadas do mesmo erro: import só de tipo, `import()`, reexport, apelido de `process` e ciclo só de tipos. Achou uma forma que escapa? Corrija a regra e acrescente o caso em `kit-gates/violacoes/`.

## Supressão

`eslint-disable` não tem efeito (`noInlineConfig`) e é acusado pela G2, assim como `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` e as tags que calam o Knip, como `@public`. A exceção de cada regra é a pasta que a define, como `config/` na G5.

## Hook

`.githooks/pre-commit` roda G1 (tipo) e G2 (lint) antes de cada commit, sobre uma cópia do que está em stage. O `npm run up` o ativa com `core.hooksPath`.
