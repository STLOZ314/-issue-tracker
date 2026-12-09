import { Router } from "express";
import { clearEstimate, getWorkload, getWorkloadIssues, setEstimate } from "../controllers/workloadController.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { issueIdParamsSchema } from "../schemas/issueSchemas.js";
import { setEstimateSchema, workloadPageSchema } from "../schemas/workloadSchemas.js";

const workloadRouter = Router();

workloadRouter.get("/", requirePermission("workload", "read"), getWorkload);
workloadRouter.get("/issues", requirePermission("workload", "read"), validateQuery(workloadPageSchema), getWorkloadIssues);
workloadRouter.put("/issues/:id/estimate", requirePermission("workload", "estimate"), validateParams(issueIdParamsSchema), validateBody(setEstimateSchema), setEstimate);
workloadRouter.delete("/issues/:id/estimate", requirePermission("workload", "estimate"), validateParams(issueIdParamsSchema), clearEstimate);

export default workloadRouter;
