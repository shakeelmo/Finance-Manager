import { redirect } from "next/navigation";
import { LoginForm } from "@/app/login/LoginForm";
import { getAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect("/dashboard");
  }

  return <LoginForm />;
}
