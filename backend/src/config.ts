import { statSync } from "node:fs";
import { join, resolve } from "node:path";

type Config = { port: number; timeZone: string; staticRoot?: string };

/** Reads the server's env. Throws on a bad value, so the server fails to start. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const config: Config = { port: parsePort(env.PORT), timeZone: parseTimeZone(env.ADMIN_TZ) };
  const staticRoot = parseStaticDir(env.STATIC_DIR);
  return staticRoot === undefined ? config : { ...config, staticRoot };
}

function parsePort(value: string | undefined): number {
  if (value === undefined || value === "") return 3000;
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer from 1 to 65535, got ${JSON.stringify(value)}`);
  }
  return port;
}

function parseTimeZone(value: string | undefined): string {
  if (value === undefined || value === "") return "UTC";
  const message = `ADMIN_TZ must be an IANA time zone name such as Europe/Moscow, got ${JSON.stringify(value)}`;
  // Temporal accepts offsets as time zones, but they do not follow DST.
  if (/^[+\-−]/.test(value)) throw new Error(message);
  try {
    return new Temporal.ZonedDateTime(0n, value).timeZoneId;
  } catch {
    throw new Error(message);
  }
}

/** The built frontend's directory, as an absolute path; it must contain `index.html`. */
function parseStaticDir(value: string | undefined): string | undefined {
  if (value === undefined || value === "") return undefined;
  const dir = resolve(value);
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`STATIC_DIR must be an existing directory, got ${JSON.stringify(value)}`);
  }
  if (!statSync(join(dir, "index.html"), { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`STATIC_DIR must contain index.html, got ${JSON.stringify(value)}`);
  }
  return dir;
}
