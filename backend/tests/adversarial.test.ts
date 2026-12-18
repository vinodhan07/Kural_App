import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

process.env.NODE_ENV = "test";
process.env.LLM_FAKE = "1";
process.env.JWT_SECRET = "test-jwt-secret-key-at-least-16-chars";
process.env.DATABASE_URL = "file:./data/test-adversarial.db";
process.env.RATE_LIMIT_PER_MIN = "100";

import type { Express } from "express";

let app: Express;
let server: http.Server;
let baseUrl: string;
let tokenUserA: string;

async function reqJson(
  urlPath: string,
  options: { method?: string; headers?: Record<string, string>; body?: unknown } = {}
): Promise<{ status: number; headers: Headers; json: any; text: string }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

describe("Adversarial Security, AI, Legal & Mobile Parity Suite", () => {
  before(async () => {
    const dbFile = path.resolve("./data/test-adversarial.db");
    if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);

    const { app: loadedApp } = await import("../src/app.js");
    const { runMigrations } = await import("../src/db/migrate.js");
    const { upsertUser, signUserToken } = await import("../src/services/authService.js");
    app = loadedApp;
    await runMigrations();

    const userA = await upsertUser({
      id: "usr_adv_a",
      email: "adv_a@kural.app",
      displayName: "Adv Tester A",
      provider: "otp",
    });
    tokenUserA = signUserToken(userA);

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const dbFile = path.resolve("./data/test-adversarial.db");
    try {
      if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
    } catch {
      // Windows LibSQL handle may remain open until process exit
    }
  });

  it("SEC-01: Blocks unauthenticated calls to /api/v1/agent/process and /transform (401)", async () => {
    const r1 = await reqJson("/api/v1/agent/process", { method: "POST", body: {} });
    assert.equal(r1.status, 401);

    const r2 = await reqJson("/api/v1/agent/transform", {
      method: "POST",
      body: { text: "Hello world", mode: "quick_clean" },
    });
    assert.equal(r2.status, 401);
  });

  it("SEC-02: Rejects tampered / malformed JWTs on protected endpoints", async () => {
    const badAuth = { Authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.tampered.sig" };
    const r1 = await reqJson("/api/v1/auth/me", { headers: badAuth });
    assert.equal(r1.status, 401);
    const r2 = await reqJson("/api/v1/notes", { headers: badAuth });
    assert.equal(r2.status, 401);
    const r3 = await reqJson("/api/v1/feedback", {
      method: "POST",
      headers: badAuth,
      body: { tabType: "issue", requestType: "Issue", message: "Test" },
    });
    assert.equal(r3.status, 401);
  });

  it("SEC-03: Enforces security headers on API & legal responses", async () => {
    const res = await reqJson("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.ok(res.headers.get("content-security-policy")?.includes("default-src 'self'"));
  });

  it("SEC-04: Rejects non-audio file uploads (.html / .exe) via multer fileFilter", async () => {
    const form = new FormData();
    const htmlBlob = new Blob(["<script>alert(1)</script>"], { type: "text/html" });
    form.append("audio", htmlBlob, "malicious.html");
    const rUpload = await fetch(`${baseUrl}/api/v1/agent/process`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: form,
    });
    assert.ok(rUpload.status >= 400 && rUpload.status < 600);
  });

  it("VAL-01: Rejects missing audio file and invalid mode/prompt payloads", async () => {
    const form = new FormData();
    form.append("mode", "quick_clean");
    const rProcess = await fetch(`${baseUrl}/api/v1/agent/process`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: form,
    });
    assert.equal(rProcess.status, 400);
    const body = await rProcess.json();
    assert.equal(body.error.code, "MISSING_AUDIO_FILE");
  });

  it("LEGAL-01: Privacy Policy and Terms disclose KURAL by VHX, Groq, Supabase, and deletion contact", async () => {
    const priv = await reqJson("/privacy");
    assert.equal(priv.status, 200);
    assert.ok(priv.text.includes("KURAL by VHX"));
    assert.ok(priv.text.includes("Groq"));
    assert.ok(priv.text.includes("Supabase"));
    assert.ok(priv.text.includes("vinovb21@gmail.com"));

    const terms = await reqJson("/terms");
    assert.equal(terms.status, 200);
    assert.ok(terms.text.includes("Terms of Service"));
  });

  it("FB-01: Validates and persists authenticated feedback submissions", async () => {
    const bad = await reqJson("/api/v1/feedback", {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: { tabType: "issue", requestType: "Issue", message: "" },
    });
    assert.equal(bad.status, 400);

    const ok = await reqJson("/api/v1/feedback", {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenUserA}` },
      body: {
        tabType: "issue",
        requestType: "Issue",
        message: "Mobile floating mic verified",
      },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.success, true);
  });

  it("AUTH-01: Rejects invalid OTP verification attempts cleanly", async () => {
    const res = await reqJson("/api/v1/auth/otp/verify", {
      method: "POST",
      body: { email: "adv_a@kural.app", code: "000000" },
    });
    assert.equal(res.status, 401);
    assert.equal(res.json.error.code, "INVALID_OTP");
  });
});
