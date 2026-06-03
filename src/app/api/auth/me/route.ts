import { getAuthenticatedUser } from "@/lib/auth";
import { apiOk } from "@/lib/http";

export async function GET() {
  const user = await getAuthenticatedUser();
  return apiOk({ user });
}
