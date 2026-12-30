# Registro de incidentes

Erros reais dos agentes que montaram este harness, na ordem dos commits. O Claude Code escreveu o código, o Codex revisou sem poder alterar nada, e uma sessão nova do Claude Haiku testou a documentação. Cada entrada aponta o commit que impede a repetição; `git show --stat <hash>` mostra o que mudou.

## 1. Quatro regras desligadas por uma opção

- **O que aconteceu:** o Claude pôs `exclude` para `node_modules` no dependency-cruiser. Os pacotes npm sumiram do grafo: G7, G11 e parte de G4 e G6 passavam sempre, mesmo com a violação que já existia no legado. Apareceu ao plantar variações das violações, ainda antes do primeiro commit dos gates.
- **Mudança:** a configuração usa só `doNotFollow`, com o motivo no comentário. Casos com pacote npm, como `G04-c`, `G07-b` e `G11`, entraram no `kit-gates/`.
- **Commit:** `641d147`

## 2. Duas cópias subindo juntas, uma falhava

- **O que aconteceu:** o `up` escrito pelo Claude gravava `core.hooksPath` em toda subida. Worktrees dividem o mesmo `.git/config`; ao subir duas ao mesmo tempo, uma perdeu a disputa pela trava do Git e parou com `could not lock config file: File exists`.
- **Mudança:** `scripts/up.mjs` só grava se o valor ainda falta, e tenta de novo se a trava está ocupada.
- **Commit:** `66482cb`

## 3. Import disfarçado passava nos gates

- **O que aconteceu:** o Codex plantou `const load = require` e `import('ex' + 'press')`, e nenhuma regra de camada acusou. Erro de tipo em `.d.ts` também passava, por causa do `skipLibCheck`.
- **Mudança:** uma regra local acusa `require` guardado em variável e `import()` com caminho montado, que o dependency-cruiser não consegue seguir. A G1 passou a checar os `.d.ts` do projeto. Casos `G06-d` e `G01-c` no kit.
- **Commit:** `a39ee16`

## 4. Uma mudança feita junto tirou arquivos da checagem de tipos

- **O que aconteceu:** na mesma leva da correção anterior, o Claude trocou o `include` dos dois `tsconfig.json` por um padrão que só pega `.ts` e `.tsx`. Arquivos `.mts` e `.cts` deixaram de ser checados, e tanto os gates quanto o kit continuaram passando. O Codex achou ao revisar a leva.
- **Mudança:** os dois `include` listam `.ts`, `.tsx`, `.mts` e `.cts`. O caso `G01-d` do kit planta um `.mts` com erro na API.
- **Commit:** `494a26e`

## 5. Tirar um falso positivo reabriu a G4

- **O que aconteceu:** a regra local acusava qualquer propriedade chamada `createRequire`. Ao restringi-la, o Claude deixou passar `import * as m from 'node:module'` seguido de `m.createRequire(...)`, que carrega um repositório dentro de `http/`. As três primeiras correções ainda deixavam alguma forma passar, ou barravam código legítimo; o Codex aprovou a quarta.
- **Mudança:** a regra passou a olhar o que é importado de `node:module` e o destino de `process.getBuiltinModule`, e não o nome da propriedade. Caso `G04-e` no kit.
- **Commit:** `afa6ec7`

## 6. O `AGENTS.md` não dizia que `any` é proibido

- **O que aconteceu:** uma sessão nova do Claude Haiku, só com o `AGENTS.md`, respondeu que o arquivo não dizia se `any` era permitido. O agente só descobriria ao rodar os gates ou no bloqueio do commit.
- **Mudança:** a proibição entrou nas regras do `AGENTS.md`, com o que fazer no lugar.
- **Commit:** `8a13790`
