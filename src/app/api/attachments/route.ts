import { AttachmentEntityType } from "@/generated/prisma/client";
import { hasPermission, requireUser } from "@/lib/auth";
import { apiError, apiOk, handleRouteError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const entityType = url.searchParams.get("entityType") as AttachmentEntityType | null;
    const entityId = url.searchParams.get("entityId");

    if (!entityType || !entityId) {
      return apiError("entityType and entityId are required", 422);
    }

    const attachments = await prisma.attachment.findMany({
      where: {
        companyId: user.companyId,
        entityType,
        entityId,
      },
      include: {
        uploadedBy: { select: { id: true, name: true, email: true } },
        reviewedBy: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return apiOk({
      items: attachments,
      canReview: hasPermission(user.role, "finance:approve"),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const formData = await request.formData();
    const file = formData.get("file");
    const entityType = formData.get("entityType")?.toString() as AttachmentEntityType | undefined;
    const entityId = formData.get("entityId")?.toString();

    if (!(file instanceof File) || !entityType || !entityId) {
      return apiError("file, entityType, and entityId are required", 422);
    }

    const uploadRoot = process.env.UPLOAD_DIR ?? "./storage/uploads";
    const safeOriginal = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const fileName = `${randomUUID()}-${safeOriginal}`;
    const relativePath = path.join(user.companyId, new Date().toISOString().slice(0, 10), fileName);
    const absolutePath = path.resolve(uploadRoot, relativePath);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, Buffer.from(await file.arrayBuffer()));

    const attachment = await prisma.attachment.create({
      data: {
        companyId: user.companyId,
        entityType,
        entityId,
        uploadedById: user.id,
        fileName,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        storageProvider: "local",
        storagePath: absolutePath,
        ...(entityType === AttachmentEntityType.INCOME ? { incomeId: entityId } : {}),
        ...(entityType === AttachmentEntityType.EXPENSE ? { expenseId: entityId } : {}),
        ...(entityType === AttachmentEntityType.PURCHASE ? { purchaseId: entityId } : {}),
        ...(entityType === AttachmentEntityType.INVESTMENT ? { investmentId: entityId } : {}),
        ...(entityType === AttachmentEntityType.INVOICE ? { invoiceId: entityId } : {}),
        ...(entityType === AttachmentEntityType.VAT_REPORT ? { vatReportId: entityId } : {}),
      },
    });

    return apiOk({ attachment }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
