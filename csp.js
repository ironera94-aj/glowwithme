import { createHash } from 'node:crypto';

/** Content-Security-Policy for the production build. Inline <script> blocks (if the build emits any) are allowed by hash only. */
export function buildCsp(html) {
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  return [
    "default-src 'self'",
    `script-src ${["'self'", ...hashes].join(' ')}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // React inline style attributes need unsafe-inline
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "connect-src 'self' https: wss: http://127.0.0.1:* ws://127.0.0.1:* http://localhost:* ws://localhost:*",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "manifest-src 'self'",
  ].join('; ');
}

export function injectCsp(html) {
  if (/http-equiv=["']Content-Security-Policy["']/i.test(html)) return html;
  const meta = `<meta http-equiv="Content-Security-Policy" content="${buildCsp(html)}" />`;
  return html.replace(/<head[^>]*>/i, (m) => `${m}\n    ${meta}`);
}
