import { chromium } from '@playwright/test';
import { extractText, getDocumentProxy } from 'unpdf';
import { type Profile, readProfile } from '../profile/index.ts';
import type { Language } from '../text/index.ts';
import { writeDocument } from './document.ts';
import { parseTailoring, type Tailoring } from './tailoring.ts';

const pageLimit = 1;

const print = async (document: string) => {
  const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.setContent(document);
    return await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: false,
    });
  } finally {
    await browser.close();
  }
};

export const readPdf = async (pdf: Uint8Array) => {
  const { text, totalPages } = await extractText(await getDocumentProxy(new Uint8Array(pdf)), {
    mergePages: true,
  });
  return { text, pages: totalPages };
};

const printWithinLimit = async (
  profile: Profile,
  language: Language,
  tailoring: Omit<Tailoring, 'language'>,
) => {
  const pdf = await print(writeDocument(profile, language, tailoring));
  const { pages } = await readPdf(pdf);
  if (pages > pageLimit) {
    throw new Error(`The CV in ${language} takes ${pages} pages, and the limit is ${pageLimit}`);
  }
  return pdf;
};

export const printStandardCv = (language: Language) =>
  printWithinLimit(readProfile(language), language, { favour: [], omit: [] });

export const printTailoredCv = (source: string) => {
  const { language, ...tailoring } = parseTailoring(source);
  return printWithinLimit(readProfile(language), language, tailoring);
};
