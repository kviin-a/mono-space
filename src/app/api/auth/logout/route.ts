import { destroyLoginSession } from "@/lib/auth";

export async function POST() {
  try {
    await destroyLoginSession();

    return Response.json({
      success: true,
      data: null,
      message: "Logout berhasil",
    });
  } catch (error) {
    console.error("POST /api/auth/logout failed:", error);

    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Gagal mengakhiri sesi login",
        },
      },
      { status: 500 },
    );
  }
}
