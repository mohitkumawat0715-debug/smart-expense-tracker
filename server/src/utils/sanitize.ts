const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Trims and escapes HTML special characters to prevent stored XSS payloads.
 */
export function escapeHtml(input: string): string {
  return input.trim().replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}
