import { Router, static as serveStatic } from "express";

export function frontendRouter(dist: string) {
  const router = Router();

  const serveIndex = serveStatic(dist, {
    etag: false,
    lastModified: false,
    setHeaders: (res) => { res.setHeader("Cache-Control", "no-store"); },
  });

  router.get(["/", "/index.html"], serveIndex);
  router.use(serveStatic(dist, { index: false }));
  router.get("/{*splat}", (req, res, next) => {
    req.url = "/index.html";
    serveIndex(req, res, next);
  });
  return router;
}
