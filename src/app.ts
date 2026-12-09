import express from "express";
import path from "node:path";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/logger.js";
import { requireAuth } from "./middleware/requireAuth.js";
import issuesRouter from "./routes/issues.js";
import triageRouter from "./routes/triage.js";
import { usersRouter } from "./routes/users.js";
import workloadRouter from "./routes/workload.js";

export const app = express();

app.use(requestLogger);

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/me", requireAuth, (req, res) => {
  res.json({ ...req.user, role: req.role });
});

app.use("/issues", requireAuth, issuesRouter);
app.use("/triage", requireAuth, triageRouter);
app.use("/users", requireAuth, usersRouter);
app.use("/api/workload", requireAuth, workloadRouter);

const dist = path.join(import.meta.dirname, "../frontend/dist");

app.use(express.static(dist));

app.get("/{*splat}", (_req, res, next) => {
  res.sendFile(
    path.join(dist, "index.html"),
    (error) => {
      if (error) next(error);
    },
  );
});

app.use(errorHandler);
