const SUMMARY_LIMIT = 280;

/** Convert untrusted feed markup to plain text. The parsed document is inert, so nothing loads or runs. */
export function htmlToText(html: string): string {
  if (!html) return "";
  const body = new DOMParser().parseFromString(html, "text/html").body;
  for (const element of body.querySelectorAll("script, style, noscript")) element.remove();
  return (body.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Trim plain text to a card-sized summary. */
export function truncate(text: string, limit = SUMMARY_LIMIT): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trimEnd()}…`;
}

/** Resolve a possibly relative URL and keep only web addresses. */
export function toWebUrl(value: string | null | undefined, base?: string): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim(), base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
