import { Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

export const AUTH_COOKIE = "ssfm_session";

export type SessionUser = {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: Role;
};

export type Permission =
  | "company:read"
  | "company:write"
  | "finance:read"
  | "finance:create"
  | "finance:update"
  | "finance:approve"
  | "reports:read"
  | "settings:write";

const rolePermissions: Record<Role, Permission[]> = {
  [Role.OWNER_ADMIN]: [
    "company:read",
    "company:write",
    "finance:read",
    "finance:create",
    "finance:update",
    "finance:approve",
    "reports:read",
    "settings:write",
  ],
  [Role.ACCOUNTANT]: ["company:read", "finance:read", "finance:create", "finance:update", "reports:read"],
  [Role.MANAGER]: ["company:read", "finance:read", "finance:create", "finance:approve", "reports:read"],
  [Role.VIEWER]: ["company:read", "finance:read", "reports:read"],
};

function authSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 24) {
    throw new Error("AUTH_SECRET must be set to a long random value.");
  }

  return new TextEncoder().encode(secret);
}

export function hasPermission(role: Role, permission: Permission) {
  return rolePermissions[role].includes(permission);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT(user)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(authSecret());
}

export async function setSessionCookie(user: SessionUser) {
  const token = await createSessionToken(user);
  const cookieStore = await cookies();

  cookieStore.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const verified = await jwtVerify(token, authSecret());
    const payload = verified.payload as SessionUser;

    if (!payload.id || !payload.companyId || !payload.role) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function getAuthenticatedUser(permission?: Permission): Promise<SessionUser | null> {
  const sessionUser = await getSessionUser();

  if (!sessionUser) {
    return null;
  }

  if (permission && !hasPermission(sessionUser.role, permission)) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      id: sessionUser.id,
      isActive: true,
    },
    select: {
      id: true,
      companyId: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!user?.companyId) {
    return null;
  }

  if (permission && !hasPermission(user.role, permission)) {
    return null;
  }

  return user as SessionUser;
}

export async function requireUser(permission?: Permission) {
  const user = await getAuthenticatedUser(permission);

  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }

  return user;
}
