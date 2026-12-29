/**
 * Transactional email helper backed by Resend (free tier: 3,000/mo, 100/day).
 * Used for Day-1 email verification and critical account security notices.
 */
import { escapeHtml } from "./markdown";

export interface SendVerificationEmailParams {
  apiKey: string;
  from: string;
  to: string;
  name: string;
  verifyUrl: string;
}

export async function sendVerificationEmail(params: SendVerificationEmailParams): Promise<{ ok: boolean; error?: string }> {
  if (!params.apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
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
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `Resend responded with status ${response.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email." };
  }
}

export interface SendPasswordResetEmailParams {
  apiKey: string;
  from: string;
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail(
  params: SendPasswordResetEmailParams
): Promise<{ ok: boolean; error?: string }> {
  if (!params.apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.resetUrl);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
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
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `Resend responded with status ${response.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email." };
  }
}

export async function sendEmailChangeVerificationEmail(
  params: SendVerificationEmailParams
): Promise<{ ok: boolean; error?: string }> {
  if (!params.apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const safeName = escapeHtml(params.name);
  const safeUrl = escapeHtml(params.verifyUrl);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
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
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `Resend responded with status ${response.status}.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send email." };
  }
}
