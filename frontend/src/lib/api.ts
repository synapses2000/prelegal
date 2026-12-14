/**
 * Calls a backend endpoint with an optional JSON body; returns the JSON
 * response, or throws an Error carrying the backend's message.
 */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail;
    throw new Error(typeof detail === "string" ? detail : "Something went wrong.");
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
