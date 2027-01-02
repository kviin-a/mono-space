type FinishStatus = "SUCCESS" | "FAILED" | "CANCELLED";

type FinishInput = {
  status: FinishStatus;
  summary?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  partialSuccess?: boolean;
  createdRecommendation?: boolean;
};

type FinishRun = (input: FinishInput) => Promise<void>;

type AnalyzeResult = {
  aiSummary?: string;
  message?: string;
  recommendations?: unknown;
};

export async function completeAnalyzeRun({
  data,
  finishRun,
}: {
  data: AnalyzeResult;
  finishRun: FinishRun;
}) {
  await finishRun({
    status: "SUCCESS",
    summary: data.aiSummary ?? data.message ?? "Analisis stok selesai",
    createdRecommendation:
      Array.isArray(data.recommendations) &&
      data.recommendations.length > 0,
  });
}

export async function failAnalyzeRun({
  errorCode,
  errorMessage,
  finishRun,
}: {
  errorCode: string;
  errorMessage: string;
  finishRun: FinishRun;
}) {
  await finishRun({
    status: "FAILED",
    errorCode,
    errorMessage,
  });
}
