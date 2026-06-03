import { requireUser } from "@/lib/auth";
import { apiOk, handleRouteError } from "@/lib/http";
import { getDashboardSummary } from "@/lib/reports";

export async function GET() {
  try {
    const user = await requireUser("reports:read");
    const [summary] = await Promise.all([getDashboardSummary(user.companyId)]);
    return apiOk(summary);
  } catch (error) {
    return handleRouteError(error);
  }
}
