class Html {
  readonly source: string;
  constructor(source: string) {
    this.source = source;
  }
}

type Part = string | Html | Part[] | undefined;

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

const write = (part: Part): string => {
  if (part === undefined) return '';
  if (Array.isArray(part)) return part.map(write).join('');
  if (part instanceof Html) return part.source;
  return part.replace(/[&<>"]/g, (character) => entities[character] ?? character);
};

export const html = (strings: TemplateStringsArray, ...parts: Part[]) =>
  new Html(strings.reduce((page, string, index) => page + write(parts[index - 1]) + string));

export const trusted = (source: string) => new Html(source);
