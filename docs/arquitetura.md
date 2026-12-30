# Arquitetura

## API

```
api/src/
  main.ts          entrada da API: cria repositórios e serviços e entrega ao http
  config/          única leitura de variáveis de ambiente
  domain/          tipos do chamado, sem dependência de nada
  http/            app Express, rotas, middlewares e tradução de erros
  services/        regras de negócio
  repositories/    única pasta que usa o Prisma
  integrations/    cliente de IA, real e fake
  jobs/            worker de triagem, um processo separado
```

Uma requisição passa por `http/` (autentica e lê a entrada), `services/` (valida e decide) e `repositories/` (lê e grava). A volta passa pela rota, que monta o JSON.

- A rota recebe os serviços por parâmetro, de `createApp` em `api/src/http/app.ts`. Ela não cria serviço nem escolhe repositório.
- O serviço recebe dados simples. O upload, por exemplo, recebe `{ user, file }`, e não a requisição.
- Erro de regra é `new AppError(status, code, message)`. `api/src/http/errors.ts` o transforma em `{ "error": code, "message": message }`.
- `req.user` é preenchido por `requireAuth`. Só leia em rota que passa por ele.

### Onde pôr código novo

| Vou criar | Lugar |
|---|---|
| Rota | `api/src/http/routes/`, registrada em `api/src/http/app.ts` |
| Regra de negócio | `api/src/services/`, com o teste ao lado (`.test.ts`) |
| Consulta ao banco | `api/src/repositories/` |
| Variável de ambiente | `api/src/config/env.ts` e `api/.env.example` |
| Chamada à IA | `api/src/integrations/ai-client.ts` |

## Front

As telas ficam em `web/src/pages/` e chamam a API por `web/src/api/`, que declara os próprios tipos. O endereço da API vem de `web/src/config/env.ts`.
