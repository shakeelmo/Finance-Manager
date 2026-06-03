import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { customerSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const q = url.searchParams.get("q");
    const where = {
      companyId: user.companyId,
      ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.customer.findMany({ where, orderBy: { name: "asc" }, skip, take }),
      prisma.customer.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, customerSchema);
    const customer = await prisma.customer.create({ data: { ...input, companyId: user.companyId } });
    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Customer", entityId: customer.id, after: customer, request });
    return apiOk({ customer }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
