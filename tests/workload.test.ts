import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { ObjectId } from "mongodb";
import { authRoles } from "../src/permissions.js";

const { getSession, userHasPermission, aggregate, find, findOneAndUpdate, sort, skip, limit, toArray } = vi.hoisted(() => ({
  getSession: vi.fn(), userHasPermission: vi.fn(), aggregate: vi.fn(), find: vi.fn(),
  findOneAndUpdate: vi.fn(), sort: vi.fn(), skip: vi.fn(), limit: vi.fn(), toArray: vi.fn(),
}));
vi.mock("../src/auth.js", () => ({
  auth: { handler: vi.fn(), api: { getSession, userHasPermission } },
}));
vi.mock("../src/db.js", () => ({
  getIssuesCollection: () => ({ aggregate, find, findOneAndUpdate }),
}));

const { app } = await import("../src/app.js");
const id = "64f0c0ffee0c0ffee0c0ff01";
const path = `/api/workload/issues/${id}/estimate`;
const issue = { _id: new ObjectId(id), title: "Test", status: "open", storyPoints: 3 };

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ user: { id: "manager", name: "Manager", role: "technicalManager" } });
  userHasPermission.mockResolvedValue({ success: true });
  aggregate.mockReturnValue({ toArray: vi.fn().mockResolvedValue([{ userId: null, name: "Unassigned", points: 3, issueCount: 1, estimatedCount: 1 }]) });
  find.mockReturnValue({ sort });
  sort.mockReturnValue({ skip });
  skip.mockReturnValue({ limit });
  limit.mockReturnValue({ toArray });
  toArray.mockResolvedValue([issue]);
  findOneAndUpdate.mockResolvedValue(issue);
});

describe("workload permissions and routes", () => {
  it("allows all signed-in roles to read, but only technical managers to estimate", () => {
    for (const [name, role] of Object.entries(authRoles)) {
      expect(role.authorize({ workload: ["read"] }).success).toBe(true);
      expect(role.authorize({ workload: ["estimate"] }).success).toBe(name === "technicalManager");
    }
  });

  it("requires authentication and checks permissions on every route", async () => {
    getSession.mockResolvedValueOnce(null);
    expect((await request(app).get("/api/workload")).status).toBe(401);
    userHasPermission.mockResolvedValue({ success: false });
    expect((await request(app).get("/api/workload")).status).toBe(403);
    expect((await request(app).get("/api/workload/issues")).status).toBe(403);
    expect((await request(app).put(path).send({ storyPoints: 3 })).status).toBe(403);
    expect((await request(app).delete(path)).status).toBe(403);
    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("returns active workload and paginates issue estimates", async () => {
    const summary = await request(app).get("/api/workload");
    expect(summary.body).toEqual([{ userId: null, name: "Unassigned", points: 3, issueCount: 1, estimatedCount: 1 }]);
    expect(aggregate.mock.calls[0][0][0]).toEqual({ $match: { status: { $in: ["open", "in-progress"] } } });
    const response = await request(app).get("/api/workload/issues?page=2");
    expect(response.status).toBe(200);
    expect(response.body.issues[0].storyPoints).toBe(3);
    expect(skip).toHaveBeenCalledWith(25);
    expect(limit).toHaveBeenCalledWith(26);
    expect((await request(app).get("/api/workload/issues?page=0")).status).toBe(400);
  });

  it("validates and saves or clears estimates with session attribution", async () => {
    for (const value of [-1, 101, 2.5, "3"]) {
      expect((await request(app).put(path).send({ storyPoints: value })).status).toBe(400);
    }
    expect((await request(app).put(path).send({ storyPoints: 3, updatedBy: "forged" })).status).toBe(400);
    expect(findOneAndUpdate).not.toHaveBeenCalled();
    expect((await request(app).put(path).send({ storyPoints: 0 })).status).toBe(200);
    const update = findOneAndUpdate.mock.calls[0][1].$set;
    expect(update.storyPoints).toBe(0);
    expect(update.updatedBy).toEqual({ userId: "manager", fullName: "Manager" });
    expect(update.updatedAt).toBeInstanceOf(Date);
    expect((await request(app).delete(path)).status).toBe(200);
    expect(findOneAndUpdate.mock.calls[1][1].$unset).toEqual({ storyPoints: "" });
    findOneAndUpdate.mockResolvedValueOnce(null);
    expect((await request(app).put(path).send({ storyPoints: 5 })).status).toBe(404);
    expect((await request(app).delete("/api/workload/issues/bad/estimate")).status).toBe(400);
  });
});
