
import {
  destroyLoginSession,
  validateRequestOrigin,
} from "@/lib/auth";

export async function POST(request: Request) {
  // 1. Validasi Origin sebelum menghapus session.
  const originError = validateRequestOrigin(request);

  if (originError) {
    return originError;
  }

  try {
    // 2. Hapus session database dan cookie.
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
