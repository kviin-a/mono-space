import { listStockAlerts } from "@/services/alert.service";

export async function GET() {
  try {
    const data = await listStockAlerts();

    return Response.json({
      success: true,
      data,
      message: "Daftar peringatan stok berhasil dimuat",
    });
  } catch (error) {
    console.error("GET /api/alerts failed:", error);

    return Response.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Gagal memuat peringatan stok",
        },
      },
      { status: 500 },
    );
  }
}
