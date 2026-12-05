import { describe, expect, it } from 'vitest';
import {
  centsToDollarInput,
  formatBudget,
  formatMoney,
  isInternalPath,
  parseDollarsToCents,
  pluralize,
  truncate,
} from '../lib/format';

describe('money formatting', () => {
  it('formats whole and fractional dollar amounts', () => {
    expect(formatMoney(125_000)).toBe('$1,250');
    expect(formatMoney(125_050)).toBe('$1,250.50');
    expect(formatMoney(0)).toBe('$0');
  });

  it('formats a budget range with an en dash', () => {
    expect(formatBudget(100_000, 200_000)).toBe('$1,000 – $2,000');
    expect(formatBudget(150_000, 150_000)).toBe('$1,500');
  });

  it('parses free-form dollar input into integer cents', () => {
    expect(parseDollarsToCents('$1,234.56')).toBe(123_456);
    expect(parseDollarsToCents(' 900 ')).toBe(90_000);
    expect(parseDollarsToCents('not a number')).toBe(0);
  });

  it('converts cents back to a form-friendly input value', () => {
    expect(centsToDollarInput(123_456)).toBe('1234.56');
    expect(centsToDollarInput(90_000)).toBe('900');
    expect(centsToDollarInput(null)).toBe('');
  });
});

describe('text helpers', () => {
  it('pluralizes only when the count is not one', () => {
    expect(pluralize(1, 'proposal')).toBe('1 proposal');
    expect(pluralize(0, 'proposal')).toBe('0 proposals');
    expect(pluralize(2, 'day')).toBe('2 days');
  });

  it('collapses whitespace before truncating', () => {
    expect(truncate('hello   world', 20)).toBe('hello world');
    expect(truncate('hello world', 8)).toBe('hello w…');
  });

  it('only accepts same-origin relative paths for post-login redirects', () => {
    expect(isInternalPath('/projects/abc?tab=1')).toBe(true);
    expect(isInternalPath('//evil.example')).toBe(false);
    expect(isInternalPath('https://evil.example')).toBe(false);
    expect(isInternalPath(null)).toBe(false);
  });
});
