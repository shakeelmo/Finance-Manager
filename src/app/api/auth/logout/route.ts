import { clearSessionCookie } from "@/lib/auth";
import { apiOk } from "@/lib/http";

export async function POST() {
  await clearSessionCookie();
  return apiOk({ ok: true });
}
