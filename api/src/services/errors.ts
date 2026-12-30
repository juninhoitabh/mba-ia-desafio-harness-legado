// Erro de regra de negócio. `status` e `code` são o contrato que a API já publica; quem monta a resposta é o http.
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
