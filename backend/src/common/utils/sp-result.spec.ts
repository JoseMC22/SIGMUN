/// <reference types="jest" />

import { readSpTotal } from './sp-result';

describe('readSpTotal', () => {
  it('reads the value of the unnamed count column', () => {
    expect(readSpTotal({ recordset: [{ '': 401 }] })).toBe(401);
  });

  it('returns 0 when the recordset is empty or missing', () => {
    expect(readSpTotal({ recordset: [] })).toBe(0);
    expect(readSpTotal({})).toBe(0);
    expect(readSpTotal(null)).toBe(0);
    expect(readSpTotal(undefined)).toBe(0);
  });

  it('returns 0 when the value is not numeric', () => {
    expect(readSpTotal({ recordset: [{ '': 'abc' }] })).toBe(0);
  });
});
