import { Router } from 'express'
import { asyncHandler } from '../errors'
import { requireAuth } from '../middlewares/auth'
import { AttachmentService } from '../../services/attachment-service'

export function attachmentRoutes(attachmentService: AttachmentService) {
  const router = Router()

  router.get(
    '/:id/download',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { attachment, filePath } = await attachmentService.getForDownload(req.user, req.params.id)
      const asciiName = attachment.originalName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')
      res.setHeader('Content-Type', attachment.mimeType)
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      )
      // Sem `allow`, o Express responde erro se qualquer pasta do caminho começa com ponto, como .balcao.
      res.sendFile(filePath, { dotfiles: 'allow' })
    }),
  )

  return router
}
