import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/settings/')({
  loader: () => {
    redirect({
      to: '/settings/language',
      throw: true,
    });
  },
});
