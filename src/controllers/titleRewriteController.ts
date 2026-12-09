import type { NextFunction, Request, Response } from "express";
import { rewriteTitle } from "../agent/rewriteTitle.js";
import { isRateLimited, isUnusableAnswer, retryAfterSeconds } from "../agent/groqErrors.js";

export async function suggestTitle(req: Request, res: Response, next: NextFunction) {
  try {
    const suggestion = await rewriteTitle(req.issue);
    res.json({ suggestion });
  } catch (error) {
    if (isRateLimited(error)) {
      const seconds = retryAfterSeconds(error);
      res.set("Retry-After", String(seconds));
      res.status(429).json({ error: `The assistant is busy. Please wait ${seconds} seconds and try again.` });
      return;
    }
    if (isUnusableAnswer(error)) {
      res.status(502).json({ error: "The assistant gave an answer I could not use. Try again." });
      return;
    }
    next(error);
  }
}
