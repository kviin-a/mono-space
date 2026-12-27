export type BoundedJsonResult =
  | { type: "success"; value: unknown }
  | { type: "too_large" }
  | { type: "invalid_json" };

export async function readBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<BoundedJsonResult> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { type: "too_large" };
  }

  if (!request.body) {
    return { type: "invalid_json" };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // The response remains a 413 even if the client stream cannot cancel.
        }
        return { type: "too_large" };
      }

      chunks.push(value);
    }
  } catch {
    return { type: "invalid_json" };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return {
      type: "success",
      value: JSON.parse(new TextDecoder().decode(bytes)),
    };
  } catch {
    return { type: "invalid_json" };
  }
}
