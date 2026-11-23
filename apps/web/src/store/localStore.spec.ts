import { describe, it, expect } from 'vitest';
import { tokenizeText } from './localStore';

describe('localStore tokenizer', () => {
  it('extracts unique lowercase alphanumeric tokens', () => {
    const tokens = tokenizeText('Lisinopril 10 mg — Valley General Hospital, 10 mg');
    expect(tokens).toContain('lisinopril');
    expect(tokens).toContain('10');
    expect(tokens).toContain('valley');
    expect(tokens.filter((t) => t === '10')).toHaveLength(1);
  });
});
