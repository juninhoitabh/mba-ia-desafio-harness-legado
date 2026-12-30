import express from 'express'
import cors from 'cors'
import { env } from '../config/env'
import { healthRoutes } from './routes/health'
import { authRoutes } from './routes/auth'
import { ticketRoutes } from './routes/tickets'
import { attachmentRoutes } from './routes/attachments'
import { statsRoutes } from './routes/stats'
import { errorHandler, notFoundHandler } from './errors'
import { AttachmentService } from '../services/attachment-service'
import { AuthService } from '../services/auth-service'
import { StatsService } from '../services/stats-service'
import { SuggestionService } from '../services/suggestion-service'
import { TicketService } from '../services/ticket-service'

type AppDependencies = {
  authService: AuthService
  ticketService: TicketService
  attachmentService: AttachmentService
  suggestionService: SuggestionService
  statsService: StatsService
  pingDatabase: () => Promise<void>
}

export function createApp(deps: AppDependencies) {
  const app = express()

  app.use(cors({ origin: env.WEB_ORIGIN }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(deps.pingDatabase))
  app.use('/api/auth', authRoutes(deps.authService))
  app.use('/api/tickets', ticketRoutes(deps.ticketService, deps.attachmentService, deps.suggestionService))
  app.use('/api/attachments', attachmentRoutes(deps.attachmentService))
  app.use('/api/stats', statsRoutes(deps.statsService))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
