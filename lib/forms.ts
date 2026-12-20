/** HTML forms post as urlencoded or multipart. Anything else must not throw a 500. */
export async function readForm(request: Request): Promise<FormData | null> {
  const type = request.headers.get("content-type") ?? "";
  const mime = type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime !== "application/x-www-form-urlencoded" && mime !== "multipart/form-data") return null;
  try {
    return await request.formData();
  } catch {
    return null;
  }
}
