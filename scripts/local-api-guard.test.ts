import { describe, expect, test } from 'vitest';
import { assertLocalApiUrl } from '../e2e/support/local-api.js';

describe('只連本機的後端', () => {
  test('本機網址通過', () => {
    expect(assertLocalApiUrl('http://localhost:3011').hostname).toBe('localhost');
    expect(assertLocalApiUrl('http://127.0.0.1:3011').hostname).toBe('127.0.0.1');
  });

  test('非本機網址在建立任何資料前就丟錯', () => {
    expect(() => assertLocalApiUrl('https://cat-care.example.com')).toThrow('只能連本機');
    expect(() => assertLocalApiUrl('http://localhost.example.com:3011')).toThrow('只能連本機');
  });
});
