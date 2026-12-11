import { useLingui } from '@lingui/react/macro';
import { Button, CopyButton, Group } from '@mantine/core';
import './catalog.ts';

/** Code to paste elsewhere, with a button that copies it; `label` names the code for assistive technology. */
export function CopyableCode({ code, label }: { code: string; label: string }) {
  const { t } = useLingui();
  return (
    <Group gap="xs" align="flex-start" wrap="nowrap">
      {/* Focusable, so a keyboard can scroll a line wider than the screen. */}
      <pre className="install-commands" tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
      <CopyButton value={code}>
        {({ copied, copy }) => (
          <Button
            className="copy-button"
            variant="default"
            size="xs"
            onClick={copy}
            aria-label={copied ? undefined : t({ id: 'item.copyLabel', message: `Copy: ${label}` })}
          >
            {copied ? t({ id: 'item.copied', message: 'Copied' }) : t({ id: 'item.copy', message: 'Copy' })}
          </Button>
        )}
      </CopyButton>
    </Group>
  );
}
