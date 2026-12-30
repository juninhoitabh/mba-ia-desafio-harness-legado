import { describe, expect, it } from 'vitest'
import { CurrentUser } from '../domain/ticket'
import { UserRepository } from '../repositories/user-repository'
import { AppError } from './errors'
import { SuggestionService } from './suggestion-service'
import { TicketService } from './ticket-service'

const agent: CurrentUser = { id: 'a1', role: 'agent' }
const customer: CurrentUser = { id: 'c1', role: 'customer' }

function buildService(customerName: string | null) {
  const tickets = {
    getById: async (_user: CurrentUser, id: string) => {
      if (id !== 't1') throw new AppError(404, 'not_found', 'Chamado não encontrado')
      return { id, title: 'Erro no login', description: 'Não entro', customerId: 'c1' }
    },
  } as unknown as TicketService
  const users = { findById: async () => (customerName ? { name: customerName } : null) } as unknown as UserRepository
  return new SuggestionService(tickets, users)
}

describe('SuggestionService', () => {
  it('usa o nome do cliente do chamado', async () => {
    expect(await buildService('Maria').suggestFor(agent, 't1')).toBe(
      'Olá, Maria! Recebemos o seu chamado "Erro no login" e a nossa equipe já está analisando.',
    )
  })

  it('usa "cliente" quando o cadastro não existe', async () => {
    expect(await buildService(null).suggestFor(agent, 't1')).toContain('Olá, cliente!')
  })

  it('recusa cliente antes de procurar o chamado', async () => {
    await expect(buildService('Maria').suggestFor(customer, 'nao-existe')).rejects.toMatchObject({ status: 403, code: 'forbidden' })
  })

  it('responde 404 para chamado inexistente', async () => {
    await expect(buildService('Maria').suggestFor(agent, 'nao-existe')).rejects.toMatchObject({ status: 404, code: 'not_found' })
  })
})
