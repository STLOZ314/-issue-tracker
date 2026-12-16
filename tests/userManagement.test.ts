import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { ObjectId } from "mongodb";
import { authRoles } from "../src/permissions.js";

const { getSession, userHasPermission, setRole, find, sort, skip, limit, toArray } = vi.hoisted(() => ({
  getSession: vi.fn(), userHasPermission: vi.fn(), setRole: vi.fn(),
  find: vi.fn(), sort: vi.fn(), skip: vi.fn(), limit: vi.fn(), toArray: vi.fn(),
}));
vi.mock("../src/auth.js", () => ({
  auth: { handler: vi.fn(), api: { getSession, userHasPermission, setRole } },
}));
vi.mock("../src/db.js", () => ({
  getDb: vi.fn(async () => ({ collection: () => ({ find }) })),
}));

const { app } = await import("../src/app.js");
const id = "64f0c0ffee0c0ffee0c0ff01";

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ user: { id: "manager", name: "Manager", role: "technicalManager" } });
  userHasPermission.mockResolvedValue({ success: true });
  find.mockReturnValue({ sort });
  sort.mockReturnValue({ skip });
  skip.mockReturnValue({ limit });
  limit.mockReturnValue({ toArray });
  toArray.mockResolvedValue([{ _id: new ObjectId(id), name: "Example", email: "example@example.com", role: "user" }]);
  setRole.mockResolvedValue({ user: { id, role: "user" } });
});

describe("role management", () => {
  it("limits the assignable-user directory to assigners and omits email addresses", async () => {
    userHasPermission.mockResolvedValueOnce({ success: false });
    expect((await request(app).get("/users/assignable")).status).toBe(403);
    expect(find).not.toHaveBeenCalled();

    toArray.mockResolvedValueOnce([{ _id: new ObjectId(id), name: "Developer", role: "developer", email: "private@example.com" }]);
    const response = await request(app).get("/users/assignable?page=2");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [{ id, name: "Developer", role: "developer" }], hasNext: false });
    expect(userHasPermission).toHaveBeenLastCalledWith({
      body: { userId: "manager", permissions: { issue: ["assign"] } },
    });
    expect(find).toHaveBeenCalledWith(
      { role: { $in: ["developer", "businessAnalyst", "qualityAnalyst"] } },
      { projection: { name: 1, role: 1 } },
    );
    expect(skip).toHaveBeenCalledWith(20);
    expect((await request(app).get("/users/assignable?page=0")).status).toBe(400);
  });

  it("only grants role management permission to Technical Managers", () => {
    for (const [name, role] of Object.entries(authRoles)) {
      expect(role.authorize({ user: ["set-role"] }).success).toBe(name === "technicalManager");
    }
  });

  it("requires authentication and permission before listing users or changing roles", async () => {
    getSession.mockResolvedValueOnce(null);
    expect((await request(app).get("/users")).status).toBe(401);
    userHasPermission.mockResolvedValue({ success: false });
    expect((await request(app).get("/users")).status).toBe(403);
    expect((await request(app).patch(`/users/${id}/role`).send({ role: "user" })).status).toBe(403);
    expect(find).not.toHaveBeenCalled();
    expect(setRole).not.toHaveBeenCalled();
  });

  it("returns only account details, with bounded pagination and surfaced failures", async () => {
    const response = await request(app).get("/users?page=2");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ users: [{ id, name: "Example", email: "example@example.com", role: "user" }], hasNext: false });
    expect(find).toHaveBeenCalledWith({}, { projection: { name: 1, email: 1, role: 1 } });
    expect(skip).toHaveBeenCalledWith(20);
    expect(limit).toHaveBeenCalledWith(21);
    expect((await request(app).get("/users?page=0")).status).toBe(400);
    toArray.mockRejectedValueOnce(new Error("Database unavailable"));
    expect((await request(app).get("/users")).status).toBe(500);
  });

  it("removes a team role without allowing a manager to change their own", async () => {
    expect((await request(app).patch(`/users/${id}/role`).send({ role: "user" })).status).toBe(200);
    expect(setRole.mock.calls[0][0].body).toEqual({ userId: id, role: "user" });
    expect((await request(app).patch("/users/manager/role").send({ role: "user" })).status).toBe(400);
    expect(setRole).toHaveBeenCalledOnce();
  });
});
