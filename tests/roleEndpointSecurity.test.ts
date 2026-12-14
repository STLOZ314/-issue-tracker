import { describe, expect, it, vi } from "vitest";
import request from "supertest";

const database = vi.hoisted(() => ({
  user: [] as Record<string, unknown>[],
  session: [] as Record<string, unknown>[],
  account: [] as Record<string, unknown>[],
  verification: [] as Record<string, unknown>[],
}));

vi.unmock("../src/auth.js");
vi.mock("../src/db.js", () => ({
  getDb: vi.fn(async () => ({})),
}));
vi.mock("better-auth/adapters/mongodb", async () => {
  const { memoryAdapter } = await import("better-auth/adapters/memory");
  return { mongodbAdapter: () => memoryAdapter(database) };
});

vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
vi.stubEnv("CLIENT_ORIGIN", "http://localhost:3000");
vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-with-more-than-thirty-two-characters");

const { auth } = await import("../src/auth.js");
const { app } = await import("../src/app.js");

describe("role management endpoint", () => {
  it("disables the direct admin role endpoint while leaving normal authentication available", async () => {
    const direct = await auth.handler(new Request("http://localhost:3000/api/auth/admin/set-role", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ userId: "self", role: "user" }),
    }));
    expect(direct.status).toBe(404);
    const session = await auth.handler(new Request("http://localhost:3000/api/auth/get-session"));
    expect(session.status).toBe(200);
  });

  it("uses the guarded route to assign and remove a role with the real auth plugin", async () => {
    const manager = await request(app).post("/api/auth/sign-up/email")
      .set("Origin", "http://localhost:3000")
      .send({ name: "Manager", email: "manager@example.com", password: "example-password-1" });
    const member = await request(app).post("/api/auth/sign-up/email")
      .set("Origin", "http://localhost:3000")
      .send({ name: "Member", email: "member@example.com", password: "example-password-2" });
    expect(manager.status).toBe(200);
    expect(member.status).toBe(200);
    const managerRecord = database.user.find((user) => user.email === "manager@example.com");
    expect(managerRecord).toBeDefined();
    if (!managerRecord) throw new Error("Missing test manager");
    managerRecord.role = "technicalManager";
    const cookie = manager.headers["set-cookie"];
    expect(cookie).toBeDefined();

    const id = member.body.user.id;
    const assign = await request(app).patch(`/users/${id}/role`).set("Cookie", cookie)
      .send({ role: "qualityAnalyst" });
    expect(assign.status).toBe(200);
    expect(assign.body.user.role).toBe("qualityAnalyst");
    const memberCookie = member.headers["set-cookie"];
    expect((await request(app).get("/users").set("Cookie", memberCookie)).status).toBe(403);
    expect((await request(app).patch(`/users/${manager.body.user.id}/role`)
      .set("Cookie", memberCookie).send({ role: "technicalManager" })).status).toBe(403);
    const remove = await request(app).patch(`/users/${id}/role`).set("Cookie", cookie)
      .send({ role: "user" });
    expect(remove.status).toBe(200);
    expect(remove.body.user.role).toBe("user");
    const self = await request(app).patch(`/users/${manager.body.user.id}/role`).set("Cookie", cookie)
      .send({ role: "user" });
    expect(self.status).toBe(400);
    const direct = await request(app).post("/api/auth/admin/set-role").set("Cookie", cookie)
      .set("Origin", "http://localhost:3000").send({ userId: manager.body.user.id, role: "user" });
    expect(direct.status).toBe(404);
  });
});
