import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { vendorSchema } from "@/lib/validation";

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
      prisma.vendor.findMany({ where, orderBy: { name: "asc" }, skip, take }),
      prisma.vendor.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, vendorSchema);
    const vendor = await prisma.vendor.create({ data: { ...input, companyId: user.companyId } });
    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Vendor", entityId: vendor.id, after: vendor, request });
    return apiOk({ vendor }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
