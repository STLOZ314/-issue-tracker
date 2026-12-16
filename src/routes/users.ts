import { Router } from "express";
import { APIError } from "better-auth/api";
import { fromNodeHeaders } from "better-auth/node";

import { auth } from "../auth.js";
import { getDb } from "../db.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { assignableRoles } from "../permissions.js";
import { setRoleSchema, userListQuerySchema } from "../schemas/userSchemas.js";

export const usersRouter = Router();

usersRouter.get(
  "/assignable",
  requirePermission("issue", "assign"),
  validateQuery(userListQuerySchema),
  async (req, res, next) => {
    try {
      const { page } = userListQuerySchema.parse(req.query);
      const pageSize = 20;
      const db = await getDb();
      const users = await db.collection<{ name: string; role: string }>("user")
        .find({ role: { $in: [...assignableRoles] } }, { projection: { name: 1, role: 1 } })
        .sort({ _id: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize + 1)
        .toArray();
      res.json({
        users: users.slice(0, pageSize).map((user) => ({
          id: user._id.toString(),
          name: user.name,
          role: user.role,
        })),
        hasNext: users.length > pageSize,
      });
    } catch (error) {
      next(error);
    }
  },
);

usersRouter.get(
  "/",
  requirePermission("user", "set-role"),
  validateQuery(userListQuerySchema),
  async (req, res, next) => {
    try {
      const { page } = userListQuerySchema.parse(req.query);
      const pageSize = 20;
      const db = await getDb();
      const users = await db.collection<{ name: string; email: string; role?: string }>("user")
        .find({}, { projection: { name: 1, email: 1, role: 1 } })
        .sort({ _id: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize + 1)
        .toArray();
      res.json({
        users: users.slice(0, pageSize).map((user) => ({
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role ?? "user",
        })),
        hasNext: users.length > pageSize,
      });
    } catch (error) {
      next(error);
    }
  },
);

usersRouter.patch(
  "/:id/role",
  requirePermission("user", "set-role"),
  validateBody(setRoleSchema),
  async (req, res, next) => {
    // Nobody changes their own role. If the only Technical Manager demoted
    // themselves, no one would be left who is allowed to fix it.
    if (req.params.id === req.user.userId) {
      res.status(400).json({ error: "You cannot change your own role" });
      return;
    }

    try {
      const result = await auth.api.setRole({
        body: { userId: req.params.id as string, role: req.body.role },
        // Passing the headers lets better-auth see WHO is asking.
        headers: fromNodeHeaders(req.headers),
      });
      res.json(result);
    } catch (err) {
      // better-auth explains itself, e.g. 404 "User not found".
      if (err instanceof APIError) {
        res.status(Number(err.statusCode)).json({ error: err.message });
        return;
      }
      next(err);
    }
  },
);
