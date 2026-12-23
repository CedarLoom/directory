import { Trans } from '@lingui/react/macro';
import { Anchor, type AnchorProps } from '@mantine/core';
import { Heart } from 'lucide-react';

/** The link to the CedarLoom page on giving money to the project, in the same tab. */
export function SponsorLink(props: AnchorProps) {
  return (
    <Anchor {...props} href="https://cedarloom.github.io/sponsor">
      <Heart aria-hidden size={14} fill="currentColor" />
      <Trans id="nav.sponsor">Sponsor</Trans>
    </Anchor>
  );
}
