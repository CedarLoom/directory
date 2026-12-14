/** The text cut to at most `maxBytes` UTF-8 bytes at a character boundary. */
export function cutToBytes(text: string, maxBytes: number): { text: string; truncated: boolean } {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= maxBytes) return { text, truncated: false };
  let end = maxBytes;
  // A continuation byte belongs to the character the cut splits; drop that character whole.
  while ((bytes[end] ?? 0) >> 6 === 0b10) end -= 1;
  return { text: new TextDecoder().decode(bytes.subarray(0, end)), truncated: true };
}
