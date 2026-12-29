/**
 * Provider-agnostic transactional email helper with retry backoff calculation.
 * Defaults to Resend free tier (3,000/mo, 100/day). To migrate to Amazon SES,
 * Postmark, or Cloudflare Email at 1M+ scale, add an adapter inside sendEmailMessage()
 * with zero changes to auth routes or the outbox queue.
 */
function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface EmailTransportConfig {
  apiKey: string;
  from: string;
  provider?: string;
}

export const EMAIL_MAX_ATTEMPTS = 5;

export function computeEmailBackoffMs(attempts: number): number {
  const scheduleMs = [
    30_000, // 30s
    2 * 60_000, // 2m
    10 * 60_000, // 10m
    30 * 60_000, // 30m
    2 * 60 * 60_000, // 2h
  ];
  const idx = Math.max(0, Math.min(attempts - 1, scheduleMs.length - 1));
  return scheduleMs[idx] ?? 2 * 60 * 60_000;
}

export async function sendEmailMessage(
  message: EmailMessage,
  config: EmailTransportConfig
): Promise<{ ok: boolean; error?: string; retryable?: boolean }> {
  if (!config.apiKey || !config.from) {
    return { ok: false, error: "Email provider is not configured.", retryable: true };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: config.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
      }),
    });

    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      return { ok: false, error: `Provider responded with status ${response.status}.`, retryable };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send email.",
      retryable: true,
    };
  }
}

export function buildVerificationEmail(params: { to: string; name: string; verifyUrl: string }): EmailMessage {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);
  return {
    to: params.to,
    subject: "Verify your BranchInk email address",
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #111827;">
        <h2 style="margin-bottom: 8px;">Welcome to BranchInk, ${safeName}.</h2>
        <p style="line-height: 1.6; color: #4b5563;">Confirm your email address to publish living posts, propose patches, and fork essays.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
            Verify Email
          </a>
        </p>
        <p style="font-size: 13px; color: #6b7280;">This link expires in 24 hours. If you did not create a BranchInk account, you can safely ignore this email.</p>
      </div>
    `,
  };
}

export function buildEmailChangeEmail(params: { to: string; name: string; verifyUrl: string }): EmailMessage {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);
  return {
    to: params.to,
    subject: "Confirm your new BranchInk email address",
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #111827;">
        <h2 style="margin-bottom: 8px;">Confirm your new email, ${safeName}.</h2>
        <p style="line-height: 1.6; color: #4b5563;">Click below to verify this email address and switch it on your BranchInk account. Your current email stays active until you confirm.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
            Verify New Email
          </a>
        </p>
        <p style="font-size: 13px; color: #6b7280;">This link expires in 24 hours. If you did not request this change, you can safely ignore this email.</p>
      </div>
    `,
  };
}

export function buildPasswordResetEmail(params: { to: string; name: string; resetUrl: string }): EmailMessage {
  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.resetUrl);
  return {
    to: params.to,
    subject: "Reset your BranchInk password",
    html: `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #111827;">
        <h2 style="margin-bottom: 8px;">Reset your password, ${safeName}.</h2>
        <p style="line-height: 1.6; color: #4b5563;">We received a request to reset the password for your BranchInk account. Click the button below to choose a new password.</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background: #0f766e; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #6b7280;">This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  };
}

export interface SendVerificationEmailParams {
  apiKey: string;
  from: string;
  to: string;
  name: string;
  verifyUrl: string;
}

export async function sendVerificationEmail(params: SendVerificationEmailParams) {
  return sendEmailMessage(buildVerificationEmail(params), { apiKey: params.apiKey, from: params.from });
}

export async function sendEmailChangeVerificationEmail(params: SendVerificationEmailParams) {
  return sendEmailMessage(buildEmailChangeEmail(params), { apiKey: params.apiKey, from: params.from });
}

export interface SendPasswordResetEmailParams {
  apiKey: string;
  from: string;
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail(params: SendPasswordResetEmailParams) {
  return sendEmailMessage(buildPasswordResetEmail(params), { apiKey: params.apiKey, from: params.from });
}
