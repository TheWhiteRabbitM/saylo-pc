import { LoaderCircleIcon } from '@/shared/icons';
import { cnTw } from '@/shared/utils';

type Props = {
  size?: number;
  animated?: boolean;
};

export const Spinner = ({ size = 120, animated = true }: Props) => (
  <LoaderCircleIcon size={size} strokeWidth={1.5} className={cnTw(animated ? 'animate-spin' : 'opacity-30')} />
);
