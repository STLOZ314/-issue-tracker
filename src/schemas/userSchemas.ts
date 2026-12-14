import { z } from "zod";

import { roleNames } from "../permissions.js";

export const setRoleSchema = z.object({
  role: z.enum([...roleNames, "user"]),
});

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
