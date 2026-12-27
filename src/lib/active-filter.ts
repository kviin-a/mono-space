export function parseIsActiveFilter(
  request: Request,
): { value: boolean | undefined } | { error: string } {
  const value = new URL(request.url).searchParams.get("isActive");

  if (value === null || value === "all") {
    return { value: undefined };
  }
  if (value === "true") {
    return { value: true };
  }
  if (value === "false") {
    return { value: false };
  }

  return { error: "isActive harus bernilai true, false, atau all" };
}
