import { invoke } from "@tauri-apps/api/core";

interface CommandError {
  message?: string;
}

function message(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const value = (error as CommandError).message;
    if (typeof value === "string") return value;
  }
  return "Something went wrong. Please try again.";
}

export async function command<T>(
  name: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(name, args);
  } catch (error) {
    throw new Error(message(error), { cause: error });
  }
}
