import { AuditAction } from "@/generated/prisma/client";
import { setSessionCookie, type SessionUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, loginSchema);
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { company: true },
    });

    if (!user || !user.isActive || !user.companyId) {
      throw new Error("Invalid email or password");
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new Error("Invalid email or password");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const sessionUser: SessionUser = {
      id: user.id,
      companyId: user.companyId,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    await setSessionCookie(sessionUser);
    await writeAuditLog({
      user: sessionUser,
      action: AuditAction.LOGIN,
      entityType: "User",
      entityId: user.id,
      request,
    });

    return apiOk({ user: sessionUser, company: user.company });
  } catch (error) {
    return handleRouteError(error);
  }
}
