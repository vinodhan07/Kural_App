import nodemailer from "nodemailer";
import { env } from "../config/env";

interface SendOtpOptions {
  to: string;
  code: string;
}

/**
 * Creates a configured Nodemailer transport
 */
function createTransporter() {
  if (env.SMTP_USER && env.SMTP_PASS) {
    const isSecure = env.SMTP_PORT === 465;
    return nodemailer.createTransport({
      host: env.SMTP_HOST || "smtp.gmail.com",
      port: env.SMTP_PORT || 465,
      secure: isSecure,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return null;
}

/**
 * Generates an accessible, sleek HTML email template for verification codes
 */
function buildOtpEmailHtml(code: string): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your Verification Code</title>
      <style>
        body {
          margin: 0;
          padding: 0;
          background-color: #0d0f12;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          color: #f8fafc;
        }
        .container {
          max-width: 520px;
          margin: 40px auto;
          background-color: #161920;
          border-radius: 16px;
          border: 1px solid #262c36;
          overflow: hidden;
          padding: 36px 32px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        }
        .header {
          text-align: center;
          padding-bottom: 24px;
          border-bottom: 1px solid #262c36;
        }
        .brand {
          font-size: 22px;
          font-weight: 700;
          letter-spacing: -0.5px;
          color: #208aef;
        }
        .content {
          padding: 32px 0;
          text-align: center;
        }
        .title {
          font-size: 20px;
          font-weight: 600;
          margin-bottom: 12px;
          color: #ffffff;
        }
        .subtitle {
          font-size: 14px;
          color: #94a3b8;
          margin-bottom: 28px;
          line-height: 1.5;
        }
        .code-box {
          display: inline-block;
          background-color: #0d0f12;
          border: 2px solid #208aef;
          border-radius: 12px;
          padding: 18px 36px;
          font-size: 36px;
          font-weight: 800;
          letter-spacing: 8px;
          color: #ffffff;
          font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace;
          margin-bottom: 24px;
        }
        .expiry {
          font-size: 13px;
          color: #64748b;
          margin-top: 8px;
        }
        .footer {
          border-top: 1px solid #262c36;
          padding-top: 20px;
          text-align: center;
          font-size: 12px;
          color: #64748b;
          line-height: 1.6;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="brand">🎙️ My Voice AI</div>
        </div>
        <div class="content">
          <div class="title">Sign in to your account</div>
          <div class="subtitle">Use the verification code below to complete your login to My Voice.</div>
          <div class="code-box">${code}</div>
          <div class="expiry">This code will expire in <strong>10 minutes</strong>.</div>
        </div>
        <div class="footer">
          If you did not request this verification code, please ignore this email.<br>
          © ${new Date().getFullYear()} My Voice AI. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Sends a 6-digit verification code to the recipient email
 */
export async function sendOtpEmail({ to, code }: SendOtpOptions): Promise<boolean> {
  const transporter = createTransporter();

  if (transporter) {
    try {
      const fromAddress = env.SMTP_FROM || `"My Voice AI" <${env.SMTP_USER}>`;
      const info = await transporter.sendMail({
        from: fromAddress,
        to,
        subject: `Your My Voice verification code: ${code}`,
        text: `Your My Voice verification code is: ${code}. This code expires in 10 minutes.`,
        html: buildOtpEmailHtml(code),
      });

      console.log(`📧 [Email Service] Successfully sent verification email to ${to} (Message ID: ${info.messageId})`);
      return true;
    } catch (err) {
      console.error(`❌ [Email Service] Failed to send email to ${to}:`, err);
      // Fall through to dev console log so development can continue
    }
  } else {
    console.warn(`
⚠️  ======================================================
📧 [Email Service] No SMTP credentials configured in .env!
    To send real emails to ${to}, add to your root .env:
    SMTP_USER=your_email@gmail.com
    SMTP_PASS=your_16_character_app_password
    SMTP_FROM="My Voice AI" <your_email@gmail.com>
======================================================
    `);
  }

  // Developer terminal preview: always log in console during development
  console.log(`🔑 [Dev Email Preview] Recipient: ${to} | Verification Code: ${code}`);
  return true;
}
