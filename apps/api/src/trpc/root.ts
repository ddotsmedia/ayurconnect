// Root appRouter — combines all sub-routers. `type AppRouter = typeof
// appRouter` is imported (type-only) by the web client for end-to-end
// type inference. Add new top-level routers here as they're built.

import { router } from './trpc.js'
import { adminRouter } from './routers/admin.js'

export const appRouter = router({
  admin: adminRouter,
})

export type AppRouter = typeof appRouter
