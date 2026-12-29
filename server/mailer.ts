import nodemailer from "nodemailer";

export type EmailDeliveryMode = "production_smtp" | "development_preview";

export interface EmailSendResult {
  delivered: boolean;
  mode: EmailDeliveryMode;
  error?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim());
}

export function getEmailDeliveryMode(): EmailDeliveryMode {
  return isSmtpConfigured() ? "production_smtp" : "development_preview";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createTransport() {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" ||
    process.env.SMTP_SECURE === "1" ||
    port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  return nodemailer.createTransport({
    host,
    port: Number.isFinite(port) ? port : 587,
    secure,
    ...(user ? { auth: { user, pass: pass || "" } } : {}),
  });
}

async function sendMailSafe(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const transport = createTransport();
  if (!transport) {
    return { delivered: false, mode: "development_preview" };
  }
  const from = process.env.SMTP_FROM?.trim() || "MAYRA AI <no-reply@mayra.local>";
  try {
    await transport.sendMail({
      from,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
    return { delivered: true, mode: "production_smtp" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "SMTP delivery failed";
    console.error("SMTP send error:", msg);
    return { delivered: false, mode: "production_smtp", error: msg };
  }
}

export async function sendVerificationEmail(
  toEmail: string,
  displayName: string,
  code: string
): Promise<EmailSendResult> {
  const safeName = escapeHtml(displayName || toEmail.split("@")[0] || "User");
  const safeCode = escapeHtml(code);
  return sendMailSafe({
    to: toEmail,
    subject: "Verify your MAYRA AI account",
    text: `Hi ${displayName || "there"},\n\nYour MAYRA AI email verification code is: ${code}\n\nThis code expires in 30 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #2a2a32;border-radius:12px;background:#111116;color:#f4f4f6;">
      <h2 style="margin:0 0 12px;color:#eab308;">Verify your MAYRA AI email</h2>
      <p style="font-size:14px;line-height:1.5;">Hi ${safeName},</p>
      <p style="font-size:14px;line-height:1.5;">Enter the 6-digit verification code below to confirm your email address:</p>
      <div style="margin:20px 0;padding:14px;text-align:center;font-size:26px;font-weight:bold;letter-spacing:6px;background:#1b1b24;border-radius:8px;color:#eab308;">${safeCode}</div>
      <p style="font-size:12px;color:#9ca3af;">This code expires in 30 minutes. If you did not create this account, you can ignore this email.</p>
    </div>`,
  });
}

export async function sendPasswordResetEmail(
  toEmail: string,
  displayName: string,
  code: string
): Promise<EmailSendResult> {
  const safeName = escapeHtml(displayName || toEmail.split("@")[0] || "User");
  const safeCode = escapeHtml(code);
  return sendMailSafe({
    to: toEmail,
    subject: "MAYRA AI password reset code",
    text: `Hi ${displayName || "there"},\n\nYour MAYRA AI password reset code is: ${code}\n\nThis code expires in 20 minutes.`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #2a2a32;border-radius:12px;background:#111116;color:#f4f4f6;">
      <h2 style="margin:0 0 12px;color:#eab308;">Password Reset Request</h2>
      <p style="font-size:14px;line-height:1.5;">Hi ${safeName},</p>
      <p style="font-size:14px;line-height:1.5;">Use this 6-digit reset code to set a new password:</p>
      <div style="margin:20px 0;padding:14px;text-align:center;font-size:26px;font-weight:bold;letter-spacing:6px;background:#1b1b24;border-radius:8px;color:#eab308;">${safeCode}</div>
      <p style="font-size:12px;color:#9ca3af;">This code expires in 20 minutes. If you did not request a password reset, please secure your account.</p>
    </div>`,
  });
}
