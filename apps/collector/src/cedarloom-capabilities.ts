import { z } from 'zod';
import type { HttpClient } from './http-client.ts';
import { jsonText } from './json-text.ts';

// The one place that pins CedarLoom's capability list; raise `promptVersion` in item-summaries.ts with it.
const capabilitiesCommit = 'd4a8ffbee86dc06eec41927dd510ec4304594a8b';
const capabilitiesUrl = `https://api.github.com/repos/CedarLoom/cedarloom/contents/brand/capabilities.json?ref=${capabilitiesCommit}`;

const capabilitiesFile = z.object({
  version: z.literal(1),
  capabilities: z.array(z.object({ id: z.string(), text: z.string().min(1).max(300) })).min(1),
});

/** The capability texts of `brand/capabilities.json` in CedarLoom/cedarloom at the pinned commit. */
export async function readCapabilities(client: HttpClient): Promise<string[]> {
  const text = await client.getText(capabilitiesUrl, {
    accept: 'application/vnd.github.raw+json',
    maxBytes: 64_000,
    json: true,
  });
  return jsonText
    .pipe(capabilitiesFile)
    .parse(text)
    .capabilities.map((capability) => capability.text);
}
