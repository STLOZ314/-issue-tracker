import { roles, statement, type RoleName } from "../../../src/permissions";

// UI permissions are only a convenience; the API makes the security decision.
export function hasRole(role: string | undefined): role is RoleName {
  return role !== undefined && Object.prototype.hasOwnProperty.call(roles, role);
}

export function can(role: string | undefined, permission: string): boolean {
  if (!hasRole(role)) return false;
  const parts = permission.split(":");
  if (parts.length !== 2 || !parts[0] || !parts[1] ||
    !Object.prototype.hasOwnProperty.call(statement, parts[0])) return false;
  return roles[role].authorize({ [parts[0]]: [parts[1]] }).success;
}
