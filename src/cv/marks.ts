import { html } from './html.ts';

const escapePattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const createMarker = (tools: string[]) => {
  const names = [...new Set(tools)].sort((a, b) => b.length - a.length).map(escapePattern);
  const marked = new RegExp(
    `(\\*[^*]+\\*|(?<![\\p{L}\\d])(?:${names.join('|')})(?![\\p{L}\\d]))`,
    'u',
  );
  return (text: string) => {
    if ((text.split('*').length - 1) % 2 !== 0) throw new Error(`A * is missing in: ${text}`);
    return text.split(marked).map((part, index) => {
      if (index % 2 === 0) return part;
      return part.startsWith('*')
        ? html`<mark>${part.slice(1, -1)}</mark>`
        : html`<strong class="tool">${part}</strong>`;
    });
  };
};
