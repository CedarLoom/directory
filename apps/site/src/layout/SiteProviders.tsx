import { I18nProvider } from '@lingui/react';
import { createTheme, localStorageColorSchemeManager, MantineProvider } from '@mantine/core';
import type { ReactNode } from 'react';
import { i18n } from '../i18n.ts';
import { cssVariables, theme } from '../theme/theme.generated.ts';

const mantineTheme = createTheme(theme);

// The key of the CedarLoom sites' theme toggles, which share one origin, so a choice holds on each.
export const colorSchemeKey = 'theme';
const colorSchemeManager = localStorageColorSchemeManager({ key: colorSchemeKey });

/** The translations and the theme every page and story renders in. */
export function SiteProviders({ children }: { children: ReactNode }) {
  return (
    <I18nProvider i18n={i18n}>
      <MantineProvider
        theme={mantineTheme}
        defaultColorScheme="auto"
        colorSchemeManager={colorSchemeManager}
        cssVariablesResolver={() => cssVariables}
      >
        {children}
      </MantineProvider>
    </I18nProvider>
  );
}
