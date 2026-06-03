import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const type = url.searchParams.get("type");
    const categories = await prisma.category.findMany({
      where: {
        companyId: user.companyId,
        ...(type ? { type: type as never } : {}),
      },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });

    return apiOk({ items: categories });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("settings:write");
    const input = await readJson(request, categorySchema);
    const category = await prisma.category.create({ data: { ...input, companyId: user.companyId } });
    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Category", entityId: category.id, after: category, request });
    return apiOk({ category }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
