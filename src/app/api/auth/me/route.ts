import { getSessionUser } from "@/lib/auth";
import { apiOk } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();
  return apiOk({ user });
}
