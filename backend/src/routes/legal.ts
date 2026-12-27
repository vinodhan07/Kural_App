import { Router, Request, Response } from "express";
import { env } from "../config/env.js";
import { rateLimitByIp } from "../limits/rateLimiter.js";
import { logJson } from "../observability/logger.js";
import {
  deleteUserAccount,
  discardEmailOtp,
  generateEmailOtp,
  verifyEmailOtp,
} from "../services/authService.js";
import { sendOtpEmail } from "../services/emailService.js";

const legalRouter = Router();

function renderLegalPage(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — KURAL by VHX</title>
  <style>
    body {
      margin: 0;
      padding: 32px 16px;
      background: #F2F7F4;
      color: #0D0F12;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      line-height: 1.65;
    }
    main {
      max-width: 760px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #DCE6E0;
      border-radius: 16px;
      padding: 32px;
    }
    .brand {
      display: inline-block;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #FF7A00;
      font-size: 13px;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    h1 { margin: 0 0 8px; font-size: 28px; }
    .updated { color: #64748B; font-size: 14px; margin-bottom: 24px; }
    h2 { margin-top: 24px; font-size: 18px; }
    ul { padding-left: 20px; }
    footer {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #E2E8F0;
      font-size: 13px;
      color: #64748B;
    }
  </style>
</head>
<body>
  <main>
    <div class="brand">KURAL by VHX</div>
    <h1>${title}</h1>
    <div class="updated">Effective Date: December 2026</div>
    ${bodyHtml}
    <footer>
      Contact: <a href="mailto:vinovb21@gmail.com">vinovb21@gmail.com</a> · Powered by VHX
    </footer>
  </main>
</body>
</html>`;
}

legalRouter.get("/privacy", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(
    renderLegalPage(
      "Privacy Policy",
      `
      <p>KURAL ("we", "our", or "the App"), built by VHX, respects your privacy. This policy explains what data KURAL collects, how it is processed, and how you control it.</p>
      <h2>1. Information We Collect</h2>
      <ul>
        <li><strong>Account Information:</strong> Your email address, display name, and optional profile photo when you sign in via Google Sign-In or Email Verification Code.</li>
        <li><strong>Voice Audio & Transcripts:</strong> Audio clips you record are sent securely over HTTPS to our backend solely to transcribe Tamil, Tanglish, and English speech into text and structured notes.</li>
        <li><strong>Notes & Usage Metrics:</strong> Your saved notes, word counts, and app preferences (language, storage policy, and cloud sync preference).</li>
      </ul>
      <h2>2. How We Process & Store Your Data</h2>
      <ul>
        <li><strong>AI Processing:</strong> Transcription does not happen on your device. Audio and transcript text are sent to our server and processed by Groq speech-to-text and language models to generate clean notes and action items. Our server deletes the audio file once processing finishes.</li>
        <li><strong>Cloud Sync:</strong> When <em>Cloud notes sync</em> is enabled in Settings, your notes are stored in Supabase (PostgreSQL) scoped strictly to your account.</li>
        <li><strong>Local Storage Controls:</strong> You can set <em>Local data storage</em> to <strong>Keep stored</strong>, <strong>Delete after 24 hours</strong>, or <strong>Never store</strong> at any time in Settings. This controls the copy on your device; notes already synced stay in your account until you delete them or your account.</li>
      </ul>
      <h2>3. Data Sharing</h2>
      <p>We do not sell your personal data and do not use your recordings or notes to train AI models. We share data only with the providers needed to run KURAL, such as Groq and Supabase.</p>
      <h2>4. Account & Data Deletion</h2>
      <p>You can delete individual notes in the app. To delete your account and all cloud data, open <strong>Account → Delete account</strong> in the app, or use our <a href="/delete-account">account deletion page</a>. You can also email <a href="mailto:vinovb21@gmail.com">vinovb21@gmail.com</a>.</p>
      `
    )
  );
});

legalRouter.get("/terms", (_req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(
    renderLegalPage(
      "Terms of Service",
      `
      <p>By using KURAL by VHX, you agree to these Terms of Service.</p>
      <h2>1. Acceptable Use</h2>
      <p>You may use KURAL for lawful personal and business voice transcription and note-taking. You are responsible for obtaining any required consent before recording others.</p>
      <h2>2. Service Availability</h2>
      <p>We strive to keep KURAL fast and reliable, though AI transcription accuracy and uptime may vary depending on network and third-party AI availability.</p>
      <h2>3. Intellectual Property</h2>
      <p>You retain full ownership of your voice recordings, transcripts, and notes. The KURAL and VHX names, logos, and app interface belong to VHX.</p>
      `
    )
  );
});

const deletionLimiter = rateLimitByIp("account_deletion", env.AUTH_RATE_LIMIT_PER_MIN, 60);

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );
}

function sendDeletionPage(res: Response, status: number, bodyHtml: string): void {
  res.status(status);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  res.send(renderLegalPage("Delete your KURAL account", bodyHtml));
}

const DELETION_INTRO = `
  <p>This permanently deletes your KURAL account and everything stored on our servers: your profile, synced notes, usage records and signed-in feedback. It cannot be undone.</p>
  <p>Notes and recordings saved on your phone are removed when you delete the account inside the app or uninstall it.</p>`;

function emailForm(message = ""): string {
  return `${DELETION_INTRO}${message}
  <form method="post" action="/delete-account">
    <p><label for="email">Account email</label><br />
    <input id="email" name="email" type="email" required maxlength="254" autocomplete="email" /></p>
    <button type="submit">Email me a code</button>
  </form>`;
}

function codeForm(email: string, message = ""): string {
  return `${DELETION_INTRO}
  <p>Enter the 6-digit code we sent to <strong>${escapeHtml(email)}</strong>.</p>${message}
  <form method="post" action="/delete-account/confirm">
    <input type="hidden" name="email" value="${escapeHtml(email)}" />
    <p><label for="code">Code</label><br />
    <input id="code" name="code" inputmode="numeric" required maxlength="6" autocomplete="one-time-code" /></p>
    <button type="submit">Permanently delete my account</button>
  </form>`;
}

const errorLine = (text: string) => `<p role="alert"><strong>${escapeHtml(text)}</strong></p>`;

/** Public deletion page required by Google Play: works without the app installed. */
legalRouter.get("/delete-account", (_req: Request, res: Response) => {
  sendDeletionPage(res, 200, emailForm());
});

legalRouter.post("/delete-account", deletionLimiter, async (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email.includes("@") || email.length > 254) {
    sendDeletionPage(res, 400, emailForm(errorLine("Enter a valid email address.")));
    return;
  }
  let code: string;
  try {
    code = await generateEmailOtp(email);
  } catch (err) {
    const message = err instanceof Error && err.message.includes("wait") ? err.message : "Please try again later.";
    sendDeletionPage(res, 429, emailForm(errorLine(message)));
    return;
  }
  try {
    await sendOtpEmail({ to: email, code });
    sendDeletionPage(res, 200, codeForm(email));
  } catch {
    await discardEmailOtp(email).catch(() => undefined);
    sendDeletionPage(res, 502, emailForm(errorLine("We could not send the code. Please try again.")));
  }
});

legalRouter.post("/delete-account/confirm", deletionLimiter, async (req: Request, res: Response) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  let user;
  try {
    user = await verifyEmailOtp(email, code);
  } catch (err) {
    sendDeletionPage(res, 400, codeForm(email, errorLine(err instanceof Error ? err.message : "Invalid code")));
    return;
  }
  try {
    await deleteUserAccount(user.id, user.email);
    logJson("info", "account_deleted", { source: "web" });
    sendDeletionPage(res, 200, "<p>Your account and its data have been deleted.</p>");
  } catch (err) {
    logJson("error", "account_deletion_failed", {
      message: err instanceof Error ? err.message : String(err),
    });
    sendDeletionPage(res, 500, emailForm(errorLine("Deletion did not finish. Please request a new code and try again.")));
  }
});

export default legalRouter;
