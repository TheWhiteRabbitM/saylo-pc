import { createFileRoute } from '@tanstack/react-router';

import { AboutSettings } from '@/features/settings';

export const Route = createFileRoute('/_app/settings/about')({
  component: AboutSettings,
});
