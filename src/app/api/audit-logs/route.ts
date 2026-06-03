import { requireUser } from "@/lib/auth";
import { apiOk, handleRouteError, pageFromSearchParams } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const user = await requireUser("settings:write");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const action = url.searchParams.get("action");
    const entityType = url.searchParams.get("entityType");
    const q = url.searchParams.get("q")?.trim();

    const where = {
      companyId: user.companyId,
      ...(action ? { action: action as never } : {}),
      ...(entityType ? { entityType } : {}),
      ...(q
        ? {
            OR: [
              { entityType: { contains: q, mode: "insensitive" as const } },
              { entityId: { contains: q, mode: "insensitive" as const } },
              { user: { name: { contains: q, mode: "insensitive" as const } } },
              { user: { email: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}
