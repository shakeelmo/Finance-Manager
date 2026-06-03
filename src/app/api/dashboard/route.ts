import { requireUser } from "@/lib/auth";
import { apiOk, handleRouteError } from "@/lib/http";
import { getDashboardSummary } from "@/lib/reports";

export async function GET() {
  try {
    const user = await requireUser("reports:read");
    return apiOk(await getDashboardSummary(user.companyId));
  } catch (error) {
    return handleRouteError(error);
  }
}
