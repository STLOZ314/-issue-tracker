import { adminClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

// Use the browser's origin so Vite can proxy /api to the server in development.
export const authClient = createAuthClient({
  plugins: [adminClient()],
})
