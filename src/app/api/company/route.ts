import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { companySchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser("company:read");
    const company = await prisma.company.findUnique({
      where: { id: user.companyId },
      include: { bankAccounts: true },
    });

    return apiOk({ company });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser("company:write");
    const input = await readJson(request, companySchema);
    const before = await prisma.company.findUnique({ where: { id: user.companyId } });
    const company = await prisma.company.update({
      where: { id: user.companyId },
      data: input,
    });

    await writeAuditLog({
      user,
      action: AuditAction.UPDATE,
      entityType: "Company",
      entityId: company.id,
      before,
      after: company,
      request,
    });

    return apiOk({ company });
  } catch (error) {
    return handleRouteError(error);
  }
}
