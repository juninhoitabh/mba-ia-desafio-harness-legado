# Ambiente

`npm run up` prepara e sobe uma cópia inteira. Cópia é qualquer pasta com o repositório: um clone ou uma worktree.

## O que é próprio de cada cópia

| Recurso | Onde fica |
|---|---|
| Identidade | nome da pasta mais um hash do caminho completo (`scripts/copy.mjs`) |
| Postgres | um projeto do Docker Compose, com contêiner, rede e volume próprios |
| Portas | três portas livres entre 20000 e 29999, guardadas em `.balcao/state.json` e mantidas enquanto estiverem livres |
| Anexos | `.balcao/uploads` |
| Logs | `.balcao/logs`, um arquivo para `api`, um para `worker` e um para `web` |
| Configuração | `api/.env` e `web/.env` |

Nada disso vai para o Git.

## Os arquivos .env

O `up` cria cada `.env` a partir do `.env.example` e regrava, a cada subida, só os endereços da cópia: `DATABASE_URL`, `DATABASE_URL_TEST`, `PORT`, `WEB_ORIGIN` e `UPLOAD_DIR` na API; `VITE_API_URL` e `WEB_PORT` no front. O resto você pode editar. Para usar a OpenAI, mude `AI_MODE` para `openai` e preencha `OPENAI_API_KEY` em `api/.env`; o padrão é `fake`, sem chave.

Os endereços não têm valor padrão no código. Sem o `.env`, a aplicação para com erro em vez de usar o banco ou a API de outra cópia.

## Subir de novo e derrubar

- `npm run up` com a cópia no ar encerra os processos dela, aplica migrations e seed e sobe tudo outra vez. Os dados ficam.
- `npm run down` encerra processos e contêiner. Banco e anexos ficam guardados.
- `npm run down -- --purge` apaga também o banco e os anexos. Rode antes de remover uma worktree, senão o volume dela sobra no Docker.

Só uma subida ou descida roda por vez em cada cópia. Se um processo não fica no ar, a subida encerra os que iniciou e sai com erro; o banco continua.

## Testes de integração

O `up` cria e migra um segundo banco, com o sufixo `_test`. Com a cópia no ar, dentro de `api/`:

```bash
npm run test:integration
```

## Problemas comuns

- **A subida falhou**: a mensagem traz o fim do log do processo que não ficou no ar. Corrija e rode `npm run up` de novo.
- **Docker parado**: inicie o Docker e repita o comando.
- **Chamado parado em "Em triagem"**: veja `.balcao/logs/worker.log`.
- **Erro de CORS**: abra o front pelo endereço informado, com `localhost`, e não com `127.0.0.1`.
- **A pasta mudou de lugar**: o caminho faz parte da identidade, então ela vira uma cópia nova, com banco vazio. Rode `npm run down -- --purge` antes de mover.
