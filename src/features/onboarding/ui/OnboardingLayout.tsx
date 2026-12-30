import { type PropsWithChildren, type ReactNode } from 'react';

type Props = PropsWithChildren<{
  pane: ReactNode;
}>;

// `h-screen`, not `min-h-screen`: `html` and `body` clip their overflow, so this root is the only element that can
// scroll the stacked narrow layout.
export const OnboardingLayout = ({ pane, children }: Props) => (
  <div
    className="grid h-screen w-screen grid-cols-1 overflow-y-auto bg-chrome-bottom text-chrome-text lg:grid-cols-2"
    style={{ appRegion: 'drag' }}
  >
    <aside className="flex min-w-0 items-center justify-center bg-chrome-brand py-10 lg:py-0">
      <div style={{ appRegion: 'no-drag' }}>{pane}</div>
    </aside>
    <div className="flex min-w-0 flex-col justify-center px-12 py-10">
      <div className="max-w-140" style={{ appRegion: 'no-drag' }}>
        {children}
      </div>
    </div>
  </div>
);
