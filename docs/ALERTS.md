# Observability & Alerts (L12)

## Telemetry Implemented
- **Request Correlation:** `X-Request-ID` header generated or propagated on every HTTP request (`observability/requestId.ts`).
- **Structured JSON Logs:** All HTTP requests and LLM calls emit single-line JSON logs with automatic secret/token redaction (`observability/logger.ts`).
- **LLM Call Tracing:** Every inference call records `model`, `promptVersion`, `inputTokens`, `outputTokens`, `costUsd`, `latencyMs`, `cached`, `fallbackUsed`, and `injectionFlagged` into `usage_events`.

## Alert Rules
| Alert | Condition | Severity | Action |
| :--- | :--- | :---: | :--- |
| Readiness Down | `/api/ready` returns `503` for > 2 minutes | Critical | Check DB connectivity and restart service |
| High 5xx Rate | > 2% of requests return `5xx` over 5 minutes | High | Inspect JSON logs by `requestId` |
| LLM Fallback Spike | `fallbackUsed=true` > 20% in 10 minutes | Medium | Check Groq API status / rate limits |
| Injection Spike | `injectionFlagged=true` > 10/min from single user | Medium | Review user activity and consider temporary block |
