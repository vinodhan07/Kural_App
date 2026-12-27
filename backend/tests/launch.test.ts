import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";

// These run the real server process: a crash or a leaked log line is only visible from outside.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kural-launch-"));
const children: ChildProcess[] = [];

async function startServer(name: string, port: number, extraEnv: Record<string, string>) {
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(port),
      LLM_FAKE: "1",
      JWT_SECRET: "launch-test-secret-long-enough",
      DATABASE_URL: `file:${path.join(dir, `${name}.db`)}`,
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      ...extraEnv,
    },
  });
  children.push(child);
  const state = { log: "", exited: false };
  child.stdout?.on("data", (d) => (state.log += d));
  child.stderr?.on("data", (d) => (state.log += d));
  child.on("exit", () => (state.exited = true));
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${url}/api/health`).then((r) => r.ok, () => false)) return { url, state };
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Server did not start: ${state.log}`);
}

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("Launch blockers", () => {
  let dev: Awaited<ReturnType<typeof startServer>>;
  before(async () => {
    dev = await startServer("dev", 5071, { NODE_ENV: "development", AUTH_RATE_LIMIT_PER_MIN: "500" });
  });
  after(() => {
    for (const child of children) child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  async function signIn(email: string) {
    const sent = await (await post(`${dev.url}/api/v1/auth/otp/send`, { email })).json();
    const res = await post(`${dev.url}/api/v1/auth/otp/verify`, { email, code: sent.data.devCode });
    assert.equal(res.status, 200);
    return (await res.json()).data as { token: string; refreshToken: string };
  }

  it("survives a failing Supabase and reports not ready", async () => {
    const stub = http.createServer((_req, res) => {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ code: "XX000", message: "stub failure" }));
    });
    await new Promise<void>((r) => stub.listen(0, "127.0.0.1", r));
    const supabaseUrl = `http://127.0.0.1:${(stub.address() as AddressInfo).port}`;
    const { url, state } = await startServer("broken", 5072, {
      NODE_ENV: "production",
      SUPABASE_URL: supabaseUrl,
      SUPABASE_SERVICE_ROLE_KEY: "stub",
    });
    const res = await post(`${url}/api/v1/feedback`, { tabType: "issue", requestType: "bug", message: "hi" });
    assert.equal(res.status, 500);
    assert.equal((await fetch(`${url}/api/ready`)).status, 503);
    assert.equal((await fetch(`${url}/api/health`)).status, 200);
    assert.equal(state.exited, false);
    stub.close();
  });

  it("production never logs login codes or claims an unsent email was sent", async () => {
    const { url, state } = await startServer("prod", 5073, { NODE_ENV: "production" });
    const first = await post(`${url}/api/v1/auth/otp/send`, { email: "a@example.com" });
    assert.equal(first.status, 500);
    assert.doesNotMatch(state.log, /Verification Code|\b\d{6}\b(?!.*timestamp)/);
    // The failed attempt must not start the resend cooldown
    assert.equal((await post(`${url}/api/v1/auth/otp/send`, { email: "a@example.com" })).status, 500);
  });

  it("parallel guesses cannot exceed five attempts", async () => {
    const email = "race@example.com";
    const sent = await (await post(`${dev.url}/api/v1/auth/otp/send`, { email })).json();
    const messages = await Promise.all(
      Array.from({ length: 40 }, async () => {
        const res = await post(`${dev.url}/api/v1/auth/otp/verify`, { email, code: "000000" });
        return (await res.json()).error.message as string;
      })
    );
    assert.equal(messages.filter((m) => m === "Invalid verification code").length, 5);
    const late = await post(`${dev.url}/api/v1/auth/otp/verify`, { email, code: sent.data.devCode });
    assert.equal(late.status, 401);
  });

  it("a correct code works once, even when submitted in parallel", async () => {
    const email = "once@example.com";
    const sent = await (await post(`${dev.url}/api/v1/auth/otp/send`, { email })).json();
    const statuses = await Promise.all(
      [1, 2, 3].map(() =>
        post(`${dev.url}/api/v1/auth/otp/verify`, { email, code: sent.data.devCode }).then((r) => r.status)
      )
    );
    assert.equal(statuses.filter((s) => s === 200).length, 1);
  });

  it("DELETE /auth/account removes the account and ends its sessions", async () => {
    const { token, refreshToken } = await signIn("delete@example.com");
    const res = await fetch(`${dev.url}/api/v1/auth/account`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    assert.equal((await post(`${dev.url}/api/v1/auth/refresh`, { refreshToken })).status, 401);
    assert.equal((await fetch(`${dev.url}/api/v1/auth/account`, { method: "DELETE" })).status, 401);
  });

  it("the web deletion page deletes an account with an emailed code", async () => {
    const email = "web-delete@example.com";
    const { refreshToken } = await signIn(email);
    assert.equal((await fetch(`${dev.url}/delete-account`)).status, 200);
    const form = (p: string, data: Record<string, string>) =>
      fetch(`${dev.url}${p}`, { method: "POST", body: new URLSearchParams(data) });
    assert.equal((await form("/delete-account", { email })).status, 200);
    const code = [...dev.state.log.matchAll(/web-delete@example\.com \| Verification Code: (\d{6})/g)].pop()![1];
    const wrong = await form("/delete-account/confirm", { email: '"><script>x</script>', code: "1" });
    assert.equal(wrong.status, 400);
    assert.doesNotMatch(await wrong.text(), /<script>/);
    assert.equal((await form("/delete-account/confirm", { email, code })).status, 200);
    assert.equal((await post(`${dev.url}/api/v1/auth/refresh`, { refreshToken })).status, 401);
  });

  it("guests on one network have separate limits, and bad uploads get clear errors", async () => {
    const send = (guest: string, name = "a.m4a", size = 1000) => {
      const form = new FormData();
      form.append("audio", new Blob([new Uint8Array(size)]), name);
      return fetch(`${dev.url}/api/v1/agent/process`, {
        method: "POST",
        headers: { "x-guest-trial": "1", "x-guest-id": guest },
        body: form,
      }).then((r) => r.status);
    };
    const a = "guest-aaaaaaaaaaaaaaaa";
    for (let i = 0; i < 5; i++) assert.equal(await send(a), 200);
    assert.equal(await send(a), 429);
    const b = "guest-bbbbbbbbbbbbbbbb";
    assert.equal(await send(b), 200);
    assert.equal(await send(b, "a.txt"), 415);
    assert.equal(await send(b, "a.m4a", 26 * 1024 * 1024), 413);
  });
});
