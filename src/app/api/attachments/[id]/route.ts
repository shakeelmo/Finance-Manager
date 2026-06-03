import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { attachmentReviewSchema } from "@/lib/validation";
import { writeAuditLog } from "@/lib/finance";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:approve");
    const { id } = await context.params;

    const before = await prisma.attachment.findFirst({
      where: { id, companyId: user.companyId },
    });

    if (!before) {
      throw new Error("NOT_FOUND");
    }

    const input = await readJson(request, attachmentReviewSchema);
    const attachment = await prisma.attachment.update({
      where: { id },
      data: {
        reviewStatus: input.reviewStatus,
        reviewNotes: input.reviewNotes,
        reviewedAt: new Date(),
        reviewedById: user.id,
      },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
        reviewedBy: { select: { id: true, name: true, email: true } },
      },
    });

    await writeAuditLog({
      user,
      action: AuditAction.UPDATE,
      entityType: "Attachment",
      entityId: id,
      before,
      after: attachment,
      request,
    });

    return apiOk({ attachment });
  } catch (error) {
    return handleRouteError(error);
  }
}
