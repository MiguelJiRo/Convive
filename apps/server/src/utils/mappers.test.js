import { describe, expect, it } from 'vitest';
import { toCamel, toSnake } from './mappers.js';

describe('toCamel', () => {
  it('convierte snake_case a camelCase', () => {
    expect(toCamel({ user_id: 1, display_name: 'Ana' })).toEqual({
      userId: 1,
      displayName: 'Ana',
    });
  });

  it('respeta keys que ya son camelCase o sin separador', () => {
    expect(toCamel({ id: 7, isActive: true })).toEqual({ id: 7, isActive: true });
  });

  it('mapea arrays elemento a elemento', () => {
    expect(
      toCamel([{ user_id: 1 }, { user_id: 2 }]),
    ).toEqual([{ userId: 1 }, { userId: 2 }]);
  });

  it('devuelve no-objetos sin tocar', () => {
    expect(toCamel(null)).toBeNull();
    expect(toCamel(42)).toBe(42);
    expect(toCamel('hola')).toBe('hola');
  });
});

describe('toSnake', () => {
  it('convierte camelCase a snake_case', () => {
    expect(toSnake({ userId: 1, displayName: 'Ana' })).toEqual({
      user_id: 1,
      display_name: 'Ana',
    });
  });

  it('respeta keys que ya son snake_case o sin separador', () => {
    expect(toSnake({ id: 7, is_active: true })).toEqual({ id: 7, is_active: true });
  });

  it('roundtrip preserva los valores con keys multi-palabra', () => {
    const original = { householdId: 3, createdAt: '2026-05-01', amountCents: 1099 };
    expect(toCamel(toSnake(original))).toEqual(original);
  });
});
