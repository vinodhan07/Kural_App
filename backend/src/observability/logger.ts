type LogLevel = "info" | "warn" | "error";

const REDACT_KEYS = /^(accessToken|refreshToken|idToken|token|token_hash|.*secret.*|.*password.*|authorization|apiKey|api_key|code|otp|cookie)$/i;
const SECRET_PATTERN = /(sk-[A-Za-z0-9_-]{8,}|gsk_[A-Za-z0-9_-]{8,}|Bearer\s+[A-Za-z0-9._-]{10,})/g;

function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(SECRET_PATTERN, "[REDACTED]");
  }
  if (Array.isArray(value)) {
    return value.map(redactValue);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? "[REDACTED]" : redactValue(v);
    }
    return out;
  }
  return value;
}

export function logJson(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(redactValue(meta) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}
