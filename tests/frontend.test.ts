import express from "express";
import { mkdtemp, mkdir, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { frontendRouter } from "../src/frontend.js";

describe("frontend delivery", () => {
  let dist: string;
  const app = express();

  beforeAll(async () => {
    dist = await mkdtemp(path.join(os.tmpdir(), "issueforge-frontend-"));
    await mkdir(path.join(dist, "assets"));
    const index = path.join(dist, "index.html");
    await writeFile(index, "<html>new version</html>".padEnd(502, " "));
    const buildTime = new Date("1980-01-01T00:00:01.000Z");
    await utimes(index, buildTime, buildTime);
    await writeFile(path.join(dist, "assets", "app.js"), "console.log('app');");
    app.use(frontendRouter(dist));
  });

  afterAll(async () => {
    if (dist) await rm(dist, { recursive: true, force: true });
  });

  it.each(["/", "/index.html", "/welcome", "/search?status=open"])(
    "serves fresh HTML for %s even with stale deployment validators",
    async (url) => {
      const response = await request(app)
        .get(url)
        .set("If-None-Match", 'W/"1f6-49773873e8"')
        .set("If-Modified-Since", "Tue, 01 Jan 1980 00:00:01 GMT");

      expect(response.status).toBe(200);
      expect(response.headers["cache-control"]).toContain("no-store");
      expect(response.headers.etag).toBeUndefined();
      expect(response.headers["last-modified"]).toBeUndefined();
      expect(response.text).toContain("new version");
    },
  );

  it("serves fresh HTML when only an old Last-Modified validator is sent", async () => {
    const response = await request(app)
      .get("/")
      .set("If-Modified-Since", "Tue, 01 Jan 1980 00:00:01 GMT");
    expect(response.status).toBe(200);
    expect(response.text).toContain("new version");
  });

  it("continues to serve static assets", async () => {
    const response = await request(app).get("/assets/app.js");
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/javascript/);
    expect(response.text).toContain("console.log");
  });
});
