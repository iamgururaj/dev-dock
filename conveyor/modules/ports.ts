import { z } from 'zod'
import { command, defineModule, middleware, query } from '../init'
import { listPorts, stopPort } from '../../lib/main/ports'

const trusted = middleware(({ ctx, next }) => {
  if (!ctx.window || ctx.sender.isDestroyed() || ctx.event.senderFrame !== ctx.sender.mainFrame)
    throw Error('Main frame required.')
  return next()
})
export const portsModule = defineModule({
  list: query.use(trusted)(async () => listPorts()),
  stop: command.use(trusted)(z.string().min(1).max(8192), async ({ input }) => {
    await stopPort(input)
  }),
})
