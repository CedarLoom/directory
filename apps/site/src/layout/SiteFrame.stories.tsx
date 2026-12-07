import type { Meta, StoryObj } from '@storybook/react-vite';
import { SiteFrame } from './SiteFrame.tsx';

const meta = { component: SiteFrame, args: { children: null } } satisfies Meta<typeof SiteFrame>;

export default meta;

export const HeaderSidebarAndFooter: StoryObj<typeof meta> = {};
