import { describe, expect, it } from 'vitest';
import { describeSaveError } from './save-error';

describe('describeSaveError', () => {
  it('explains a full browser storage', () => {
    const error = new DOMException('quota', 'QuotaExceededError');
    expect(describeSaveError(error)).toContain('storage is full');
  });

  it('names the reason of other errors', () => {
    expect(describeSaveError(new Error('boom'))).toBe('Changes could not be saved in this browser: boom');
    expect(describeSaveError('x')).toBe('Changes could not be saved in this browser');
  });
});
