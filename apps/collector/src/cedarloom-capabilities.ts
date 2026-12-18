import capabilities from '@cedarloom/design-tokens/capabilities.json' with { type: 'json' };
import { z } from 'zod';

// The capability list of @cedarloom/design-tokens, the package of the CedarLoom release the workspace catalog pins;
// raise `promptVersion` in item-summaries.ts with that pin.
const capabilitiesFile = z.object({
  version: z.literal(1),
  capabilities: z.array(z.object({ id: z.string(), text: z.string().min(1).max(300) })).min(1),
});

/** The capability texts of CedarLoom's `capabilities.json` in the pinned package. */
export async function readCapabilities(): Promise<string[]> {
  return capabilitiesFile.parse(capabilities).capabilities.map((capability) => capability.text);
}
