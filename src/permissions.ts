import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";

// Every thing a role can be allowed to do, grouped by resource.
export const statement = {
  // The plugin's own "user" and "session" actions (set-role, ban, ...)
  ...defaultStatements,
  issue: ["create", "classify", "close", "assign", "delete", "markFixed"],
  comment: ["create", "deleteAny"],
  testCase: ["create", "setResult", "delete"],
  timeLog: ["create"],
  workload: ["read", "estimate"],
  ai: ["rewriteTitle"],
} as const;

export const ac = createAccessControl(statement);

// Which role gets which actions. Anything not listed is refused.
export const roles = {
  developer: ac.newRole({
    workload: ["read"],
    ai: ["rewriteTitle"],
    issue: ["create", "markFixed"],
    comment: ["create"],
    timeLog: ["create"],
  }),
  businessAnalyst: ac.newRole({
    workload: ["read"],
    ai: ["rewriteTitle"],
    issue: ["create", "classify", "close", "assign"],
    comment: ["create"],
  }),
  qualityAnalyst: ac.newRole({
    workload: ["read"],
    ai: ["rewriteTitle"],
    issue: ["create"],
    comment: ["create"],
    testCase: ["create", "setResult", "delete"],
  }),
  productManager: ac.newRole({
    workload: ["read"],
    ai: ["rewriteTitle"],
    issue: ["create", "assign"],
    comment: ["create"],
  }),
  technicalManager: ac.newRole({
    workload: ["read", "estimate"],
    ai: ["rewriteTitle"],
    issue: ["create", "assign", "delete"],
    comment: ["create", "deleteAny"],
    user: ["set-role"],
  }),
};

// Better Auth assigns its default "user" role to accounts awaiting a role.
export const authRoles = {
  ...roles,
  user: ac.newRole({ workload: ["read"] }),
};

export type RoleName = keyof typeof roles;
export const roleNames = Object.keys(roles) as [RoleName, ...RoleName[]];

// The roles an issue may be assigned to (Application Requirement 4).
export const assignableRoles = [
  "developer",
  "businessAnalyst",
  "qualityAnalyst",
] as const satisfies readonly RoleName[];
