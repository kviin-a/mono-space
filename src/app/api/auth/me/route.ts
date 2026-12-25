import { requireAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) return auth.response;

  return Response.json({
    success: true,
    data: {
      id: auth.user.id.toString(),
      name: auth.user.name,
      email: auth.user.email,
      role: auth.user.role,
    },
    message: "Sesi login aktif",
  });
}
