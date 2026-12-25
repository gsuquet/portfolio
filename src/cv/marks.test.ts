import { expect, test } from 'vitest';
import { html } from './html.ts';
import { createMarker } from './marks.ts';

const mark = createMarker(['Java', 'AWS', 'CDK for Terraform', 'Terraform']);
const print = (text: string) => html`${mark(text)}`.source;
const tool = (name: string) => `<strong class="tool">${name}</strong>`;

test('marks results between stars, and tools by name', () => {
  expect(print('Java for *50+ teams* on AWS.')).toBe(
    `${tool('Java')} for <mark>50+ teams</mark> on ${tool('AWS')}.`,
  );
});

test('prefers the longest tool, and leaves words that only start like one', () => {
  expect(print('CDK for Terraform, not JavaScript')).toBe(
    `${tool('CDK for Terraform')}, not JavaScript`,
  );
});

test('escapes what it marks', () => {
  expect(print('*<b>*')).toBe('<mark>&lt;b&gt;</mark>');
});

test('refuses a star without its pair', () => {
  expect(() => mark('from *days to minutes')).toThrow(/from \*days/);
});
