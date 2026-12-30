import { UserRoundIcon } from '@/shared/icons';
import { cnTw } from '@/shared/utils';

import { avatarColor } from './avatarColor';

type Props = {
  label: string;
  /** The account id in hex. With it the colour is the one the phone gives this person; without it, one from the label. */
  account?: string;
  alt?: string;
  size?: '24' | '32' | '36' | '40' | '44' | '48' | '96' | '136';
};

const graphemes = new Intl.Segmenter();

function getInitial(label: string): string | undefined {
  const [first] = Array.from(graphemes.segment(label.trim()), ({ segment }) => segment);

  return first?.toLocaleUpperCase();
}

/**
 * An account avatar: the first letter of `label`, or a person glyph when it has none. The glyph is hidden from
 * assistive tech unless `alt` names it.
 */
export const Avatar = ({ label, account, alt, size = '40' }: Props) => {
  const initial = getInitial(label);
  const name = initial === undefined ? alt : (alt ?? label);

  return (
    <span
      role={name === undefined ? undefined : 'img'}
      aria-label={name}
      aria-hidden={name === undefined ? true : undefined}
      className={cnTw(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold select-none',
        avatarColor(account, label),
        size === '24' && 'size-6 text-xs',
        size === '32' && 'size-8 text-sm',
        size === '36' && 'size-9 text-base',
        size === '44' && 'size-11 text-xl',
        size === '40' && 'size-10 text-lg',
        size === '48' && 'size-12 text-xl',
        size === '96' && 'size-24 text-3xl',
        size === '136' && 'size-34 text-4xl',
      )}
    >
      {initial ?? (
        <UserRoundIcon
          className={cnTw(
            size === '24' && 'size-3',
            size === '32' && 'size-3.5',
            size === '36' && 'size-4',
            size === '44' && 'size-5',
            size === '40' && 'size-4',
            size === '48' && 'size-5',
            size === '96' && 'size-10',
            size === '136' && 'size-14',
          )}
        />
      )}
    </span>
  );
};
