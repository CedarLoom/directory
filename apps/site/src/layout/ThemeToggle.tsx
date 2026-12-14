import { useLingui } from '@lingui/react/macro';
import { UnstyledButton, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { Moon, Sun } from 'lucide-react';

/** The light and dark switch of the top bar; the page follows the system scheme until it is pressed. */
export function ThemeToggle() {
  const { t } = useLingui();
  const { setColorScheme } = useMantineColorScheme();
  // Light until hydrated, as the static page renders; the icons follow the scheme by CSS from the first paint.
  const dark = useComputedColorScheme('light') === 'dark';
  return (
    <UnstyledButton
      className="theme-toggle"
      aria-label={t({ id: 'nav.darkTheme', message: 'Dark theme' })}
      aria-pressed={dark}
      onClick={() => setColorScheme(dark ? 'light' : 'dark')}
    >
      <Moon aria-hidden className="theme-toggle-moon" size={18} />
      <Sun aria-hidden className="theme-toggle-sun" size={18} />
    </UnstyledButton>
  );
}
