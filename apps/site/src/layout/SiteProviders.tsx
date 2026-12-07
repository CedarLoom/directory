import { I18nProvider } from '@lingui/react';
import { createTheme, localStorageColorSchemeManager, MantineProvider } from '@mantine/core';
import type { ReactNode } from 'react';
import { i18n } from '../i18n.ts';
import { cssVariables, theme } from '../theme/theme.generated.ts';

const mantineTheme = createTheme(theme);

// Own key: a scheme another Mantine site on this origin stored must not override the system scheme the colors follow.
export const colorSchemeKey = 'cedarloom-directory-color-scheme';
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
