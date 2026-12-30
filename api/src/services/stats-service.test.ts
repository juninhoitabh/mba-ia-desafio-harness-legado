import { describe, expect, it } from 'vitest'
import { StatsRepository } from '../repositories/stats-repository'
import { StatsService } from './stats-service'

const empty: StatsRepository = {
  countByStatus: async () => [],
  countByCategory: async () => [],
  countByPriority: async () => [],
}

describe('StatsService', () => {
  it('devolve todas as chaves zeradas sem chamados', async () => {
    expect(await new StatsService(empty).getStats()).toEqual({
      byStatus: { open: 0, in_progress: 0, resolved: 0 },
      byCategory: { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 },
    })
  })

  it('conta chamado sem triagem como untriaged', async () => {
    const stats = await new StatsService({
      countByStatus: async () => [{ key: 'open', total: 3 }],
      countByCategory: async () => [{ key: null, total: 1 }, { key: 'billing', total: 2 }],
      countByPriority: async () => [{ key: null, total: 1 }, { key: 'urgent', total: 2 }],
    }).getStats()
    expect(stats.byStatus.open).toBe(3)
    expect(stats.byCategory).toMatchObject({ billing: 2, untriaged: 1 })
    expect(stats.byPriority).toMatchObject({ urgent: 2, untriaged: 1 })
  })

  it('repassa a falha do banco', async () => {
    const service = new StatsService({ ...empty, countByCategory: () => Promise.reject(new Error('banco fora')) })
    await expect(service.getStats()).rejects.toThrow('banco fora')
  })
})
