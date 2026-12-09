import type { NextFunction, Request, Response } from "express";
import { ObjectId, type Filter } from "mongodb";
import { getIssuesCollection } from "../db.js";
import type { Issue } from "../data/issues.js";
import type { z } from "zod";
import type { setEstimateSchema, workloadPageSchema } from "../schemas/workloadSchemas.js";

const activeIssues: Filter<Issue> = { status: { $in: ["open", "in-progress"] } };
const pageSize = 25;

export async function getWorkload(_req: Request, res: Response, next: NextFunction) {
  try {
    const groups = await getIssuesCollection().aggregate([
      { $match: activeIssues },
      { $group: {
        _id: { $ifNull: ["$assignedTo.userId", null] },
        name: { $first: { $ifNull: ["$assignedTo.fullName", "Unassigned"] } },
        points: { $sum: { $ifNull: ["$storyPoints", 0] } },
        issueCount: { $sum: 1 },
        estimatedCount: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$storyPoints", null] }, null] }, 1, 0] } },
      } },
      { $project: { _id: 0, userId: "$_id", name: 1, points: 1, issueCount: 1, estimatedCount: 1 } },
      { $sort: { name: 1, userId: 1 } },
    ]).toArray();
    res.json(groups);
  } catch (error) {
    next(error);
  }
}

export async function getWorkloadIssues(req: Request, res: Response, next: NextFunction) {
  try {
    const { page } = req.query as unknown as z.infer<typeof workloadPageSchema>;
    const issues = await getIssuesCollection()
      .find(activeIssues, { projection: { title: 1, status: 1, assignedTo: 1, storyPoints: 1 } })
      .sort({ _id: 1 }).skip((page - 1) * pageSize).limit(pageSize + 1).toArray();
    res.json({ issues: issues.slice(0, pageSize), hasNext: issues.length > pageSize });
  } catch (error) {
    next(error);
  }
}

export async function setEstimate(req: Request, res: Response, next: NextFunction) {
  try {
    const { storyPoints } = req.body as z.infer<typeof setEstimateSchema>;
    const issue = await getIssuesCollection().findOneAndUpdate(
      { _id: new ObjectId(req.params.id as string) },
      { $set: { storyPoints, updatedBy: req.user, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!issue) {
      res.status(404).json({ error: "Issue not found" });
      return;
    }
    res.json(issue);
  } catch (error) {
    next(error);
  }
}

export async function clearEstimate(req: Request, res: Response, next: NextFunction) {
  try {
    const issue = await getIssuesCollection().findOneAndUpdate(
      { _id: new ObjectId(req.params.id as string) },
      { $unset: { storyPoints: "" }, $set: { updatedBy: req.user, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!issue) {
      res.status(404).json({ error: "Issue not found" });
      return;
    }
    res.json(issue);
  } catch (error) {
    next(error);
  }
}
