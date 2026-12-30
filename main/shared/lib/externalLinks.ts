/** The address to hand to the browser, or `null` for anything that is not a plain https page. */
export function toExternalLink(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  return parsed.protocol === 'https:' ? parsed.href : null;
}
