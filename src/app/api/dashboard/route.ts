import { requireAuthenticatedUser } from "@/lib/auth";
import { getDashboardOverview } from "@/services/dashboard.service";

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if ("response" in auth) return auth.response;

  try {
    const data = await getDashboardOverview(auth.user.role);

    return Response.json({
      success: true,
      data,
      message: "Ringkasan dashboard berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/dashboard failed:", error);

    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Gagal memuat ringkasan dashboard",
        },
      },
      { status: 500 },
    );
  }
}
