import { describe, it, expect } from 'vitest';
import { greeting, partOfDay } from '@/lib/capture/greeting';

const at = (hour: number) => new Date(2026, 9, 2, hour, 30);

describe('partOfDay', () => {
  it.each([
    [4, 'evening'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [17, 'afternoon'],
    [18, 'evening'],
    [23, 'evening'],
  ] as const)('reads %i:30 as %s', (hour, part) => {
    expect(partOfDay(hour)).toBe(part);
  });
});

describe('greeting', () => {
  it('uses the first name when there is one', () => {
    expect(greeting('Ralph', at(20))).toBe('Good evening, Ralph.');
  });

  it('drops the name rather than greeting nobody by it', () => {
    expect(greeting(null, at(9))).toBe('Good morning.');
    expect(greeting('   ', at(9))).toBe('Good morning.');
  });

  it('trims stray whitespace from the name', () => {
    expect(greeting('  Ada ', at(14))).toBe('Good afternoon, Ada.');
  });
});
