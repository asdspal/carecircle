import { describe, it, expect } from 'vitest';
import { RECONCILE_VERSION } from './index';

describe('shared-reconcile', () => {
  it('exports version', () => {
    expect(RECONCILE_VERSION).toBe('0.1.0');
  });
});
