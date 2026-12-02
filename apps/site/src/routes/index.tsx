import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '../home/HomePage.tsx';
import { runMeta } from '../meta-data.ts';

export const Route = createFileRoute('/')({ component: Home });

function Home() {
  return <HomePage meta={runMeta} tiles={import.meta.env.FRONT_TILES} />;
}
