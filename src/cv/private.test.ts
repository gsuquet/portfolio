import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { describe, expect, test } from 'vitest';

const phoneNumber =
  /(?:\+|\b00)\d{1,3}[\s.-]?\(?\d(?:[\s.()-]*\d){7,}|\b0[1-9](?:[\s.-]?\d{2}){4}\b/g;

const holdsPhoneNumber = (text: string) =>
  [...text.matchAll(phoneNumber)].some(([number]) => !/6(0{8})$/.test(number.replace(/\D/g, '')));

const withoutDrawing = (text: string) =>
  text.replace(/\s(?:d|points|transform|viewBox)="[^"]*"/g, '');

const isTailoring = (text: string) => /^language:/m.test(text);

const committed = spawnSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .stdout.split('\0')
  .filter((file) => file && existsSync(file))
  .filter((file) => !file.endsWith('package-lock.json') && !file.startsWith('.mise/locks/'));

describe('the public repository', () => {
  const digits = ['1', '23', '45', '67', '89'];

  test.each([
    `+33 ${digits.join(' ')}`,
    `0033${digits.join('')}`,
    `0${digits.join(' ')}`,
    `0${digits.join('.')}`,
  ])('recognises a phone number in each notation', (number) => {
    expect(holdsPhoneNumber(`Call ${number} today`)).toBe(true);
  });

  test('lets the made-up number of the tests and the README through', () => {
    expect(holdsPhoneNumber('phone: "+33 6 00 00 00 00"')).toBe(false);
  });

  test('holds no phone number, no tailoring and no PDF', () => {
    expect(committed).toContain('content/profile/person.yaml');
    const text = (file: string) => {
      const read = readFileSync(file, 'utf8');
      return extname(file) === '.svg' ? withoutDrawing(read) : read;
    };
    expect(committed.filter((file) => holdsPhoneNumber(text(file)))).toEqual([]);
    expect(
      committed.filter((file) => /ya?ml/.test(extname(file)) && isTailoring(text(file))),
    ).toEqual([]);
    expect(committed.filter((file) => extname(file) === '.pdf')).toEqual([]);
  });
});
