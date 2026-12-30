import { createFileRoute } from '@tanstack/react-router';

import { DeviceSettings } from '@/features/user-manager';

export const Route = createFileRoute('/_app/settings/device')({
  component: DeviceSettings,
});
