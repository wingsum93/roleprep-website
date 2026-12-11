import createClient from "openapi-fetch";
import type { paths, components } from "./schema.gen";
export type Schema = components["schemas"];
export const api = createClient<paths>({ baseUrl: window.location.origin });
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function unwrap<T>(
  request: Promise<{ data?: T; error?: Schema["Error"] }>,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw new ApiError(error.code, error.message);
  if (data === undefined) throw new Error("The server returned no data.");
  return data;
}
export const operationId = () => crypto.randomUUID();
