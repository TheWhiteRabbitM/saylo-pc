import { HeartIcon } from '@/shared/icons';

type Props = {
  count?: number;
  reaction?: boolean;
};

export const UnreadCount = ({ count = 0, reaction }: Props) => {
  if (count <= 0 && !reaction) return null;

  return (
    <span className="flex items-center gap-1">
      {reaction ? (
        <span className="flex size-5 items-center justify-center rounded-full bg-chrome-badge">
          <HeartIcon className="size-3 fill-current text-chrome-on-badge" />
        </span>
      ) : null}
      {count > 0 ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-chrome-badge px-1.5 text-2xs font-bold text-chrome-on-badge">
          {count}
        </span>
      ) : null}
    </span>
  );
};
