import assert from 'node:assert/strict';
import test from 'node:test';
import { basicPetUsage, decodePetUsage, quotaWindow } from './usage.ts';

test('quota snapshot preserves zero and unknown separately', () => {
  const data = decodePetUsage({ kind: 'quota', primary: { remaining: 0, minutes: 300 },
    secondary: { remaining: 101, resetsAt: 'tomorrow' }, credits: 0, privateDetails: { secret: 'ignored' } });
  assert.deepEqual(data, { kind: 'quota', primary: { remaining: 0, minutes: 300, resetsAt: null },
    secondary: { remaining: null, minutes: null, resetsAt: null }, credits: 0, provider: undefined });
  assert.equal(quotaWindow({ remainingPercent: NaN }).remaining, null);
});

test('provider response permits safe balance rows and discards malformed data', () => {
  const data = decodePetUsage({ kind: 'provider', name: 'API', model: 'code', balanceState: 'available',
    balance: [{ amount: 1.25, unit: 'USD' }, { amount: -1, unit: 'USD' }, { amount: 'oops', unit: 'USD' }],
    apiUnlimited: true,
    todayTokens: 0, totalTokens: 25 });
  assert.deepEqual(data.balance, [{ amount: 1.25, unit: 'USD' }, { amount: -1, unit: 'USD' }]);
  assert.equal(data.apiUnlimited, true);
  assert.equal(data.todayTokens, 0);
  assert.throws(() => decodePetUsage({ kind: 'unexpected' }));
});

test('older remote hosts may expose aggregate quotas above 100 percent', () => {
  assert.deepEqual(basicPetUsage({ totalTokens: 42, estimatedCostUsd: 0, primaryRemainingPercent: 175,
    primaryRemainingAggregated: true }), { kind: 'basic', remaining: 175, aggregated: true, tokens: 42, cost: 0 });
});
