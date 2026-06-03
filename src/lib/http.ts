import { NextResponse } from "next/server";
import { z } from "zod";

export type ApiError = {
  error: string;
  details?: unknown;
};

export function apiOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function apiError(error: string, status = 400, details?: unknown) {
  return NextResponse.json<ApiError>({ error, details }, { status });
}

export async function readJson<T>(request: Request, schema: z.ZodType<T>) {
  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);

  if (!parsed.success) {
    throw new ValidationError(parsed.error.flatten());
  }

  return parsed.data;
}

export class ValidationError extends Error {
  constructor(public details: unknown) {
    super("Validation failed");
  }
}

export function handleRouteError(error: unknown) {
  if (error instanceof ValidationError) {
    return apiError("Validation failed", 422, error.details);
  }

  if (error instanceof Error) {
    if (error.message === "UNAUTHENTICATED") {
      return apiError("Login required", 401);
    }

    if (error.message === "FORBIDDEN") {
      return apiError("You do not have permission to perform this action", 403);
    }

    if (error.message === "NOT_FOUND") {
      return apiError("Record not found", 404);
    }

    return apiError(error.message, 500);
  }

  return apiError("Unexpected error", 500);
}

export function pageFromSearchParams(searchParams: URLSearchParams) {
  const page = Math.max(Number(searchParams.get("page") ?? 1), 1);
  const pageSize = Math.min(Math.max(Number(searchParams.get("pageSize") ?? 20), 1), 100);
  const skip = (page - 1) * pageSize;

  return {
    page,
    pageSize,
    skip,
    take: pageSize,
  };
}

export function dateRangeFromSearchParams(searchParams: URLSearchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from && !to) {
    return undefined;
  }

  return {
    ...(from ? { gte: new Date(from) } : {}),
    ...(to ? { lte: new Date(to) } : {}),
  };
}
