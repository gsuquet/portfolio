import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { readPdf } from '../src/cv/index.ts';
import { addressOf, cvAddress, listDestinations } from '../src/page/address.ts';
import { readInterface } from '../src/page/interface.ts';
import { readProfile } from '../src/profile/index.ts';
import { type Language, languages } from '../src/text/index.ts';

const destinations = listDestinations(readProfile('en').jobs);
const pages = languages.flatMap((language) =>
  destinations.map((destination) => ({ language, address: addressOf(destination, language) })),
);

const recordProblems = (page: Page) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) problems.push(`Request to ${request.url()}`);
  });
  return problems;
};

const withoutSpaces = (text: string) => text.replace(/\s+/g, '');

const themeButton = (page: Page) => page.locator('[data-theme-button]');

for (const { address, language } of pages) {
  test.describe(address, () => {
    test('renders without errors, and fits the screen', async ({ page }) => {
      const problems = recordProblems(page);
      const response = await page.goto(address);
      expect(response?.status()).toBe(200);
      expect(new URL(page.url()).pathname).toBe(address);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('h1')).toHaveCount(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
      expect(problems).toEqual([]);
    });

    test('grows with the text size of the browser, and still fits', async ({ page }) => {
      await page.goto(address);
      const sizes = await page.evaluate(() => {
        const root = document.documentElement;
        for (const box of document.querySelectorAll('details')) box.open = true;
        const texts = [document.body, ...document.querySelectorAll('h1, h2, h3')];
        const measure = () =>
          texts.map((text) => Number.parseFloat(getComputedStyle(text).fontSize));
        const before = measure();
        root.style.fontSize = '200%';
        const [body, ...headings] = measure().map((size, index) => size / (before[index] ?? size));
        return {
          body,
          slowestHeading: Math.min(...headings),
          overflow: root.scrollWidth - root.clientWidth,
        };
      });
      expect(sizes.body).toBe(2);
      expect(sizes.slowestHeading).toBeGreaterThan(1.1);
      expect(sizes.overflow).toBe(0);
    });

    for (const colorScheme of ['light', 'dark'] as const) {
      test(`is accessible in ${colorScheme} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.goto(address);
        await page.locator('details').evaluateAll((boxes) => {
          for (const box of boxes.slice(0, 1)) box.setAttribute('open', '');
        });
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual(
          [],
        );
      });
    }
  });
}

test('every internal link and declared address answers', async ({ page, request }) => {
  const links = new Set<string>();
  for (const { address } of pages) {
    await page.goto(address);
    const found = await page
      .locator('a[href], link[href]')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('href') ?? ''));
    for (const link of found) {
      const url = new URL(link.replace('https://gsuquet.com', ''), page.url());
      if (url.hostname === 'localhost') links.add(url.pathname);
    }
  }
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const listed = [...sitemap.matchAll(/<loc>https:\/\/gsuquet\.com([^<]+)<\/loc>/g)].map(
    ([, address]) => address,
  );
  expect(listed.sort()).toEqual(pages.map(({ address }) => address).sort());
  for (const link of links) {
    const response = await request.get(link, { maxRedirects: 0 });
    expect(response.status(), link).toBe(200);
  }
});

test('each page names its address in every language', async ({ page }) => {
  for (const destination of destinations) {
    for (const language of languages) {
      await page.goto(addressOf(destination, language));
      const alternates = await page
        .locator('link[hreflang]')
        .evaluateAll((links) =>
          links.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]),
        );
      const absolute = (to: Language) => `https://gsuquet.com${addressOf(destination, to)}`;
      expect(alternates).toEqual([
        ['en', absolute('en')],
        ['fr', absolute('fr')],
        ['x-default', absolute('en')],
      ]);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        absolute(language),
      );
    }
  }
});

test('the links below a job lead to a newer job, then an older one', async ({ page }) => {
  const withPage = readProfile('en').jobs.filter((job) => job.page);
  const [newer, job, older] = withPage;
  if (!newer || !job || !older) throw new Error('Three jobs with a page are needed');
  await page.goto(addressOf({ job: job.slug }, 'en'));
  await expect(page.getByRole('link', { name: `Newer job ${newer.title}` })).toBeVisible();
  await expect(page.getByRole('link', { name: `Older job ${older.title}` })).toBeVisible();
});

test('the home page leads with the latest job and ends with the homelab', async ({ page }) => {
  await page.goto('/');
  const layers = page.getByRole('navigation', { name: 'Main work, newest first' }).locator('a');
  await expect(layers.first()).toHaveAttribute('href', '/work/norauto-platform/');
  await layers.last().click();
  await expect(page).toHaveURL('/projects/#homelab');
  await expect(page.locator('#homelab')).toBeInViewport();
});

test('the projects page leads with the homelab and its map, then Atrium', async ({ page }) => {
  for (const language of languages) {
    await page.goto(addressOf('projects', language));
    const projects = page.locator('.project');
    expect(await projects.evaluateAll((sections) => sections.map(({ id }) => id))).toEqual([
      'homelab',
      'atrium',
      'smart-home',
      'fertility-tracker',
      'portfolio',
    ]);
    await expect(projects.first().locator('.planes')).toBeVisible();
    for (const [slug, map] of [
      ['homelab', 'platform'],
      ['portfolio', 'site'],
    ] as const) {
      await expect(page.locator(`#${slug} .button`)).toHaveAttribute(
        'href',
        addressOf(map, language),
      );
    }
  }
});

test('the whole map preview on the home page leads to the map', async ({ page }) => {
  for (const language of languages) {
    await page.goto(addressOf('home', language));
    const preview = page.locator('.map .planes');
    await preview.scrollIntoViewIfNeeded();
    const box = await preview.boundingBox();
    if (!box) throw new Error('The preview is not drawn');
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    await expect(page).toHaveURL(addressOf('platform', language));
  }
});

test('each page has its own link preview', async ({ page, request }) => {
  for (const language of languages) {
    const images = new Set<string>();
    for (const destination of destinations) {
      const address = addressOf(destination, language);
      await page.goto(address);
      const image = await page.locator('meta[property="og:image"]').getAttribute('content');
      const response = await request.get(new URL(image ?? '').pathname);
      expect(response.status(), address).toBe(200);
      expect(response.headers()['content-type']).toBe('image/png');
      const body = await response.body();
      expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([1200, 630]);
      images.add(body.toString('base64'));
    }
    expect(images.size).toBe(destinations.length);
  }
});

test('every link to the CV downloads it, and says that it is a PDF', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('a[href$=".pdf"]');
  expect(await links.count()).toBeGreaterThan(1);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('download');
    await expect(link).toContainText('PDF');
  }
});

test('the language link keeps the visitor on the same page', async ({ page }) => {
  await page.goto('/work/s3-self-service/');
  await page.getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL('/fr/work/s3-self-service/');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('/work/s3-self-service/');
});

test('the theme follows the device, then the visitor’s choice', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await background();
  expect(dark).not.toBe(light);
  await expect(themeButton(page)).toHaveAccessibleName('Switch to light mode');
  await themeButton(page).click();
  expect(await background()).toBe(light);
  await expect(themeButton(page)).toHaveAccessibleName('Switch to dark mode');
  await page.goto('/about/');
  expect(await background()).toBe(light);
});

test('the saved theme applies before the page is drawn', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.addInitScript(() => {
    new MutationObserver((_records, observer) => {
      if (!document.body) return;
      observer.disconnect();
      document.documentElement.dataset.themeAtBody = document.documentElement.dataset.theme;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme-at-body', 'dark');
});

test('the CV is a PDF in the language of the page', async ({ page, request }) => {
  for (const language of languages) {
    await page.goto(addressOf('home', language));
    const link = page.getByRole('main').getByRole('link', { name: 'CV' });
    await expect(link).toHaveAttribute('href', cvAddress(language));
    const response = await request.get(cvAddress(language));
    expect(response.headers()['content-type']).toBe('application/pdf');
    const { text } = await readPdf(await response.body());
    expect(withoutSpaces(text)).toContain(withoutSpaces(readProfile(language).summary));
  }
});

test('employer logos have a name, tool logos are silent, and all of them load', async ({
  page,
}) => {
  await page.goto('/work/');
  const logos = page.getByRole('main').locator('img');
  const states = await logos.evaluateAll((images) =>
    (images as HTMLImageElement[]).map((image) => image.complete && image.naturalWidth > 0),
  );
  expect(states.length).toBeGreaterThan(0);
  expect(states).not.toContain(false);
  await expect(page.getByRole('img', { name: 'Decathlon' })).toHaveCount(1);
  const terraform = page.getByRole('listitem').filter({ hasText: /^Terraform$/ });
  await expect(terraform.first().locator('img')).toHaveAttribute('alt', '');
});

test('an employer logo opens the page of the job, then the website of the company', async ({
  page,
}) => {
  for (const language of languages) {
    const { jobs } = readProfile(language);
    await page.goto(addressOf('work', language));
    for (const { company, logo, page: jobPage, slug, title } of jobs) {
      const job = page.getByRole('listitem').filter({
        has: page.getByRole('heading', { name: title, exact: true }),
      });
      const link = job.getByRole('link', { name: company, exact: true });
      if (logo && jobPage) {
        await expect(link).toHaveAttribute('href', addressOf({ job: slug }, language));
      } else {
        await expect(link).toHaveCount(0);
      }
    }
    for (const { company, page: jobPage, slug, website } of jobs) {
      if (!jobPage || !website) continue;
      await page.goto(addressOf({ job: slug }, language));
      const link = page.getByRole('main').getByRole('link', { name: company, exact: true });
      await expect(link).toHaveAttribute('href', website);
    }
  }
});

test('the development page is not in the built site', async ({ request }) => {
  for (const address of ['/dev/', '/fr/dev/']) {
    expect((await request.get(address)).status()).toBe(404);
  }
});

for (const address of ['/projects/platform/', '/how-this-site-is-built/']) {
  test(`no box of ${address} moves when it opens`, async ({ page }) => {
    await page.goto(address);
    const boxes = await page.locator('summary').all();
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      await box.scrollIntoViewIfNeeded();
      const before = await box.evaluate((element) => element.getBoundingClientRect().toJSON());
      await box.click();
      await expect(box.locator('..')).toHaveAttribute('open');
      expect(await box.evaluate((element) => element.getBoundingClientRect().toJSON())).toEqual(
        before,
      );
    }
  });
}

test('the keyboard follows the order on the screen in the header', async ({ page }) => {
  await page.goto('/');
  await expect(themeButton(page)).toBeVisible();
  const places = await page.locator('header :is(a, button):visible').evaluateAll((controls) =>
    controls.map((control) => {
      const { bottom, left, top } = control.getBoundingClientRect();
      return { left, middle: (bottom + top) / 2 };
    }),
  );
  const read = places.toSorted((a, b) =>
    Math.abs(a.middle - b.middle) > 20 ? a.middle - b.middle : a.left - b.left,
  );
  expect(places).toEqual(read);
});

test('on a phone, the sections stay at the bottom of the screen', async ({ page }, { project }) => {
  test.skip(project.name !== 'phone');
  for (const language of languages) {
    await page.goto(addressOf('home', language));
    const bar = page.getByRole('navigation', { name: readInterface(language).navigation.label });
    await expect(bar).toHaveCount(1);
    for (const section of ['work', 'projects', 'about', 'home'] as const) {
      const link = bar.getByRole('link', { name: readInterface(language).navigation[section] });
      await link.tap();
      await expect(page).toHaveURL(addressOf(section, language));
      await expect(link).toHaveAttribute('aria-current', 'page');
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await expect(link).toBeInViewport({ ratio: 1 });
      const [content, top] = await Promise.all([
        page
          .locator('footer a')
          .last()
          .evaluate((element) => element.getBoundingClientRect().bottom),
        bar.evaluate((element) => element.getBoundingClientRect().top),
      ]);
      expect(content).toBeLessThanOrEqual(top + 1);
    }
  }
  await page.goto('/work/s3-self-service/');
  await expect(page.locator('[aria-current="true"]:visible')).toHaveText('Work');
});

test('on a wide screen, the sections are in the header', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop');
  await page.goto('/work/');
  const { label } = readInterface('en').navigation;
  await expect(page.getByRole('navigation', { name: label })).toHaveCount(1);
  const current = page.locator('header [aria-current="page"]');
  await expect(current).toHaveText('Work');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 400 });
  await expect(current).not.toBeInViewport();
  await page.goto('/work/');
  await page.getByRole('navigation', { name: label }).getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL('/');
  await expect(current).toHaveText('Home');
});

test('the header never covers what the keyboard reaches', async ({ page }) => {
  await page.goto('/work/');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.locator('footer a').first().focus();
  const links = await page.locator('main a').count();
  for (let step = 0; step < links; step++) {
    await page.keyboard.press('Shift+Tab');
    const uncovered = await page.evaluate(() => {
      const link = document.activeElement as HTMLElement;
      const { left, top } = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(left + 2, top + 2));
    });
    expect(uncovered).toBe(true);
  }
});

test('the browser bar takes the colour of the chosen theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const bars = () =>
    page
      .locator('meta[name="theme-color"]')
      .evaluateAll((metas) => metas.map((meta) => meta.getAttribute('content')));
  const [, dark] = await bars();
  await themeButton(page).click();
  expect(await bars()).toEqual([dark, dark]);
  await page.goto('/about/');
  await expect(themeButton(page)).toBeVisible();
  expect(await bars()).toEqual([dark, dark]);
});

test('unknown addresses show the not found page in the right language', async ({ page }) => {
  for (const [address, heading] of [
    ['/nowhere/', 'Page not found'],
    ['/fr/nulle-part/', 'Page introuvable'],
  ] as const) {
    const response = await page.goto(address);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
});

test('an address without its last slash leads to the page', async ({ request }) => {
  for (const [address, location] of [
    ['/work', '/work/'],
    ['/work?from=cv', '/work/?from=cv'],
    ['/fr/projects/platform', '/fr/projects/platform/'],
    ['/work/index.html', '/work/'],
  ] as const) {
    const response = await request.get(address, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(location);
  }
});

test('files have a type and a lifetime, and the headers file stays private', async ({
  request,
  page,
}) => {
  await page.goto('/');
  const stylesheet = await page.locator('link[rel="stylesheet"]').first().getAttribute('href');
  const { 'cache-control': lifetime, 'content-type': type } = (
    await request.get(stylesheet ?? '')
  ).headers();
  expect(lifetime).toBe('public, max-age=31536000, immutable');
  expect(type).toContain('text/css');
  expect((await request.get('/_headers')).status()).toBe(404);
  expect((await request.get('/cv/')).status()).toBe(404);
});

test('the browser is told to load nothing from elsewhere', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toContain("default-src 'none'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
});

for (const { address } of pages) {
  test(`${address} stays light, and does not move while it loads`, async ({ page }) => {
    let weight = 0;
    page.on('response', async (response) => {
      weight += (await response.body().catch(() => Buffer.alloc(0))).length;
    });
    await page.addInitScript(() => {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const { value } = entry as PerformanceEntry & { value: number };
          const root = document.documentElement;
          root.dataset.shift = String(Number(root.dataset.shift ?? 0) + value);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(address, { waitUntil: 'networkidle' });
    expect(weight).toBeLessThan(170_000);
    const shift = await page.evaluate(() => Number(document.documentElement.dataset.shift ?? 0));
    expect(shift).toBeLessThan(0.01);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a map box opens from the keyboard, and closes again', async ({ page }) => {
    await page.goto('/projects/platform/');
    const box = page.locator('details').filter({ hasText: 'Syncs from Git' });
    await box.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(box.getByText('One per cluster')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(box.getByText('One per cluster')).toBeHidden();
  });

  test('the theme button stays out of the way', async ({ page }) => {
    await page.goto('/');
    await expect(themeButton(page)).toBeHidden();
  });
});
