import { Router, Request, Response } from "express";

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
        <li><strong>AI Processing:</strong> Audio and transcript text are processed via Groq speech-to-text and language models to generate clean notes and action items.</li>
        <li><strong>Cloud Sync:</strong> When <em>Cloud notes sync</em> is enabled in Settings, your notes are stored in Supabase (PostgreSQL) scoped strictly to your account.</li>
        <li><strong>Local Storage Controls:</strong> You can set <em>Local data storage</em> to <strong>Keep stored</strong>, <strong>Delete after 24 hours</strong>, or <strong>Never store</strong> at any time in Settings.</li>
      </ul>
      <h2>3. Data Sharing & Model Improvement</h2>
      <p>We do not sell your personal data. You may toggle <em>Improve the model for everyone</em> off at any time inside Settings.</p>
      <h2>4. Account & Data Deletion</h2>
      <p>You can delete individual notes in the app or request complete account and cloud data deletion by emailing <a href="mailto:vinovb21@gmail.com">vinovb21@gmail.com</a>.</p>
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

export default legalRouter;
