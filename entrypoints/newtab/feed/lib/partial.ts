/**
 * A feed can be far larger than its newest posts need (some sites put every post, in full, in one file).
 * The download stops early, and this cuts what was read after its last complete entry and closes the
 * document, so the newest posts parse like a whole feed. Returns null when no entry was read or the
 * format cannot be cut this way (JSON Feed).
 */
export function closePartialFeed(text: string): string | null {
  const end = Math.max(endOfLast(text, "</item>"), endOfLast(text, "</entry>"));
  if (end < 0) return null;
  const head = text.slice(0, end);
  if (/<rss[\s>]/.test(head)) return `${head}</channel></rss>`;
  const rdf = /<((?:[\w.-]+:)?RDF)[\s>]/i.exec(head);
  if (rdf) return `${head}</${rdf[1]}>`;
  if (/<feed[\s>]/.test(head)) return `${head}</feed>`;
  return null;
}

function endOfLast(text: string, tag: string): number {
  const index = text.lastIndexOf(tag);
  return index < 0 ? -1 : index + tag.length;
}
