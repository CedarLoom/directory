import { Trans, useLingui } from '@lingui/react/macro';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';
import './catalog.ts';

/** The CedarLoom command that adds an extension from its repository, which CedarLoom runs only once approved. */
export function ExtensionInstall({ name, source }: { name: string; source: string }) {
  const { t } = useLingui();
  return (
    <InstallSection
      note={
        <Trans id="item.extensionInstallNote">
          The command that adds this extension to CedarLoom, which runs none of its code until you approve it.
        </Trans>
      }
    >
      <CopyableCode
        code={`cedarloom ext add ${source}`}
        label={t({ id: 'item.extensionInstallCommand', message: `Command to add ${name} to CedarLoom` })}
      />
    </InstallSection>
  );
}
