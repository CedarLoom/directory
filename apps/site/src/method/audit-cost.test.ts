import { expect, it } from 'vitest';
import { formatUsd } from './audit-cost.ts';

const en = (value: number, options: Intl.NumberFormatOptions) => new Intl.NumberFormat('en', options).format(value);

it('formats dollar amounts to cents and keeps two significant digits under one cent', () =>
  expect([0, 0.001669, 0.005, 0.01, 1.125407].map((amount) => formatUsd(amount, en))).toEqual([
    '$0.00',
    '$0.0017',
    '$0.005',
    '$0.01',
    '$1.13',
  ]));
