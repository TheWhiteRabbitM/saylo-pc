// @vitest-environment happy-dom

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';

import { MessageText } from './MessageText';

describe('MessageText', () => {
  it('opens an https link outside the app', () => {
    render(<MessageText text="see https://example.com" />);

    const link = screen.getByTestId(TEST_IDS.chatMessageLink);
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', 'https://example.com/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders text without links as plain text', () => {
    const { container } = render(<MessageText text="hello there" />);

    expect(screen.queryByTestId(TEST_IDS.chatMessageLink)).toBeNull();
    expect(container).toHaveTextContent('hello there');
  });
});
