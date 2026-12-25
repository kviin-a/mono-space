import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";

export async function requireWorkspacePageUser() {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) {
    if (auth.response.status === 401) redirect("/login");
    throw new Error("Could not verify workspace access.");
  }

  return auth.user;
}
