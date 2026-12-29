# Security Policy

Thank you for helping keep **BranchInk** and its users safe.

## Supported Versions

Only the latest deployed code on the `main` branch (`branchink.bmrauf.me` and `branchink-admin.bmrauf.me`) receives security updates.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for suspected security vulnerabilities.

Instead, report issues privately using one of these channels:
1. **GitHub Security Advisories:** Open a private draft advisory under the repository's *Security* tab.
2. **Direct contact:** Reach out through the contact links at [https://bmrauf.me](https://bmrauf.me).

Please include:
- A clear description of the issue and potential impact.
- Steps or a minimal request sample to reproduce it.
- The affected URL or file path, if known.

I aim to acknowledge valid reports within 48 hours and ship a fix as quickly as possible.

## Core Security Boundaries

- **Isolated admin surface:** `apps/admin` runs on a separate Cloudflare Worker, origin, cookie prefix, signing secret, and `noindex` policy from `apps/web`.
- **Auth & sessions:** Salted PBKDF2-SHA256 password hashing (Web Crypto), optional TOTP 2FA (AES-256-GCM encrypted secrets + hashed recovery codes), WebAuthn Passkeys, and revocable device sessions (`user_sessions`).
- **Request hardening:** Same-origin CSRF validation (`Origin` and `Sec-Fetch-Site`) across all cookie-authenticated mutations, strict CSP headers, escaped Markdown rendering, Zod input validation, Cloudflare Turnstile plus honeypot/timing bot guards, and multi-layer rate limiting.
- **Secrets:** Never commit `.env` files or API keys. Production secrets live strictly inside Cloudflare Worker secret bindings.
