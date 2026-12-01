import { SlideError } from "./contracts.js";

/** Azure timeout is in milliseconds here; configuration is read lazily without loading secret files. */
export interface AzureSettings { endpoint: string; apiKey: string; deployment: string; apiVersion: string; timeoutMs: number }

/** Reads the repository's existing Azure names. Throws a safe configuration error without values. */
export function readAzureSettings(env: NodeJS.ProcessEnv = process.env): AzureSettings {
  const timeout = Number(env.AZURE_OPENAI_TIMEOUT ?? 60);
  const endpoint = env.AZURE_OPENAI_ENDPOINT ?? "";
  let validEndpoint = false;
  try { const u = new URL(endpoint); validEndpoint = u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash; } catch { /* Report only the safe configuration category below. */ }
  if (!validEndpoint || !env.AZURE_OPENAI_API_KEY?.trim() || !env.AZURE_OPENAI_DEPLOYMENT?.trim() || !Number.isFinite(timeout) || timeout <= 0 || timeout > 600) throw new SlideError("configuration");
  return { endpoint, apiKey: env.AZURE_OPENAI_API_KEY, deployment: env.AZURE_OPENAI_DEPLOYMENT, apiVersion: env.AZURE_OPENAI_API_VERSION ?? "2024-10-21", timeoutMs: timeout * 1000 };
}

/** Validates the listener setting; a conflict or malformed port never selects a different port. */
export function readPort(value = process.env.HTML_SLIDE_WRITER_PORT): number {
  if (value !== undefined && !/^\d+$/.test(value)) throw new RangeError("Invalid HTML_SLIDE_WRITER_PORT");
  const port = value === undefined ? 8003 : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError("Invalid HTML_SLIDE_WRITER_PORT");
  return port;
}
