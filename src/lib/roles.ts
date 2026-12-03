// Admin panel rollari va ularning ierarxiyasi (jose'siz — mijozda ham ishlatsa bo'ladi)

export const ROLES = ["admin", "superadmin", "owner"] as const;
export type Role = (typeof ROLES)[number];

const RANK: Record<Role, number> = { admin: 1, superadmin: 2, owner: 3 };

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  superadmin: "Super admin",
  owner: "Egasi (owner)",
};

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** role kamida `min` darajasidami? (owner > superadmin > admin) */
export function roleAtLeast(role: Role | null | undefined, min: Role): boolean {
  return !!role && RANK[role] >= RANK[min];
}
