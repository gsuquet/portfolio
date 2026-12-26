# The CV never goes through Astro

The CV is written as HTML in memory and printed by Playwright. The site build has no way to receive a tailoring, so a
phone number cannot reach a public file, a cache or a failed build's leftovers. In a trial of a tailored Astro build that
failed half-way, the trial left the phone number in `.astro/`. The cost is a small HTML template outside Astro.
