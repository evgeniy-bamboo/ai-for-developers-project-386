type Config = { port: number; timeZone: string };

/** Reads the server's env. Throws on a bad value, so the server fails to start. */
export function parseConfig(env: Record<string, string | undefined>): Config {
  return { port: parsePort(env.PORT), timeZone: parseTimeZone(env.ADMIN_TZ) };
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
