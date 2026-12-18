import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CollectionError, parseSourceUpdatedAt, validateFutureMonth, validateRoute } from '../src/collector.js';

describe('bounded public collection input', () => {
  it('accepts a reversed airport pair without hardcoding ICN as the departure', () => {
    expect(() => validateRoute('SIN', 'ICN')).not.toThrow();
  });

  it.each([['ICN', 'ICN'], ['SEL', 'SIN.*'], ['icn', 'SIN'], ['', 'JFK']])(
    'rejects unsafe or identical route %s → %s before any browser work', (origin, destination) => {
      expect(() => validateRoute(origin, destination)).toThrow(CollectionError);
    },
  );

  it('rejects partial current and too-distant months', () => {
    const now = new Date('2026-09-07T03:00:00Z');
    expect(() => validateFutureMonth('2026-09', now)).toThrow(CollectionError);
    expect(() => validateFutureMonth('2027-09', now)).toThrow(CollectionError);
    expect(() => validateFutureMonth('2026-11', now)).not.toThrow();
  });
});

describe('Korean Air source timestamp', () => {
  it.each([
    '좌석 상황은 대한민국 시간(2026년 12월 19일 01:30) 기준',
    '좌석 현황은 한국 시간 2026년 12월 19일 01:30 기준 정보로 실시간 현황이 아닙니다.',
  ])('reads the displayed update time from %s', (text) => {
    expect(parseSourceUpdatedAt(text)).toBe('2026-12-19T01:30:00+09:00');
  });
});

describe('local CLI failure protocol without network access', () => {
  it.each([
    [[], 'INVALID_ARGUMENTS'],
    [['--origin', 'ICN', '--origin', 'SIN', '--month', '2027-04'], 'INVALID_ARGUMENTS'],
    [['--origin', 'ICN', '--destination', 'SIN', '--month', '2027-13'], 'INVALID_MONTH'],
  ] as const)('prints one sanitized JSON error for invalid input %j', (args, code) => {
    let result: { stdout?: Buffer; stderr?: Buffer; status?: number } | undefined;
    try {
      execFileSync(process.execPath, [path.resolve('node_modules/tsx/dist/cli.mjs'), 'scripts/local-collect.ts', ...args], { stdio: 'pipe' });
    } catch (error) {
      result = error as typeof result;
    }
    expect(result?.status).toBe(1);
    expect(String(result?.stdout)).toBe('');
    const failure = JSON.parse(String(result?.stderr));
    expect(failure).toEqual({ code, message: expect.any(String) });
  });
});
