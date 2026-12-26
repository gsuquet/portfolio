import type { APIRoute } from 'astro';
import { addressOf, listDestinations } from '../page/address.ts';
import { readProfile } from '../profile/index.ts';
import { languages } from '../text/index.ts';

export const GET: APIRoute = ({ site }) => {
  const addresses = listDestinations(readProfile('en').jobs).flatMap((destination) =>
    languages.map((language) => new URL(addressOf(destination, language), site).href),
  );
  const urls = addresses.map((address) => `<url><loc>${address}</loc></url>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
  );
};
