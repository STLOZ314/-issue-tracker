import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins";

import { getDb } from "./db.js";
import { ac, authRoles } from "./permissions.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set - add it to your .env file`);
  return value;
}

const db = await getDb();

export const auth = betterAuth({
  baseURL: requireEnv("BETTER_AUTH_URL"),
  secret: requireEnv("BETTER_AUTH_SECRET"),
  trustedOrigins: [requireEnv("CLIENT_ORIGIN")],
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: true },
  // Keep role changes behind the route that prevents self-demotion.
  disabledPaths: ["/admin/set-role"],
  plugins: [
    admin({
      ac,
      roles: authRoles,
      // The default "user" role has read-only workload access until assigned a team role.
      adminRoles: ["technicalManager"],
    }),
  ],
});
