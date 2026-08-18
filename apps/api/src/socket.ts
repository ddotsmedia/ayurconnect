import { createServer, type Server as HttpServer } from 'node:http'
import { Server as SocketIOServer } from 'socket.io'
import type { FastifyInstance } from 'fastify'

export type SocketBundle = {
  http: HttpServer
  io: SocketIOServer
}

export function createSocketServer(fastify: FastifyInstance): SocketBundle {
  const http = createServer()
  const io = new SocketIOServer(http, {
    cors: {
      origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000').split(','),
      credentials: true,
    },
  })

  // Session check via Better Auth on every new connection. Captures user
  // id AND role — role is an additionalField per apps/api/src/auth.ts;
  // needed for the /admin namespace's role gate below.
  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie ?? ''
      const headers = new Headers({ cookie: cookieHeader })
      const sess = (await fastify.auth.api.getSession({ headers })) as
        { user?: { id: string; role?: string } } | null
      if (sess?.user) {
        ;(socket.data as { userId?: string; role?: string }).userId = sess.user.id
        ;(socket.data as { userId?: string; role?: string }).role   = sess.user.role
      }
      next()
    } catch (err) {
      fastify.log.warn({ err }, 'socket auth check failed')
      next() // unauthenticated connections allowed for public namespaces
    }
  })

  const forum = io.of('/forum')
  forum.on('connection', (socket) => {
    fastify.log.info({ id: socket.id, userId: socket.data.userId }, 'forum socket connected')
    socket.on('ping', (cb) => typeof cb === 'function' && cb('pong'))
  })

  const consult = io.of('/consult')
  consult.on('connection', (socket) => {
    fastify.log.info({ id: socket.id, userId: socket.data.userId }, 'consult socket connected (Phase 3 stub)')
    socket.on('ping', (cb) => typeof cb === 'function' && cb('pong'))
  })

  // /admin namespace — role-gated at connection time. Scaffold for realtime
  // admin events (approval:new, approval:updated, etc.). No emitters wired
  // yet — the moderation mutations (/doctors/_admin/queue, hospitals ditto,
  // tRPC admin.verify.*) don't call adminNs.emit() yet. When they do, this
  // namespace + the web-side useAdminEvents hook are the delivery path.
  const admin = io.of('/admin')
  admin.use((socket, next) => {
    const role = (socket.data as { role?: string }).role
    if (role !== 'ADMIN') {
      fastify.log.warn({ id: socket.id, userId: socket.data.userId, role }, 'admin socket rejected — role != ADMIN')
      return next(new Error('unauthorized'))
    }
    next()
  })
  admin.on('connection', (socket) => {
    fastify.log.info({ id: socket.id, userId: socket.data.userId }, 'admin socket connected')
    socket.on('ping', (cb) => typeof cb === 'function' && cb('pong'))
  })

  return { http, io }
}
