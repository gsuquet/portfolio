<picture>
  <source srcset="assets/logo/portfolio-dark.svg" media="(prefers-color-scheme: dark)">
  <img src="assets/logo/portfolio-light.svg" alt="The portfolio logo: three stacked bars, the top one lit" width="96" height="96">
</picture>

# portfolio

<https://gsuquet.com>, owned by [Gabriel Suquet](https://github.com/gsuquet).

## Project description

With portfolio you can write a career once, in English and French, and turn it into a website, a CV in PDF and text to
paste into LinkedIn.

Unlike a site and a CV kept by hand, portfolio reads both from the same files, so they cannot disagree on a date, a role
or a client. A missing translation stops the build.

```mermaid
flowchart LR
    content["content/: career, pages, maps"]
    tailoring["Tailoring: private, outside the repository"]
    site["Website"]
    cv["Standard CV, English and French"]
    linkedin["LinkedIn text"]
    tailored["Tailored CV"]
    content --> site
    content --> cv
    content --> linkedin
    content --> tailored
    tailoring --> tailored
```

## Who this project is for

This project is intended for Gabriel, who wants to keep his career up to date in one place, and for platform engineers
who want to see how the site is built.

## Project dependencies

Before using portfolio, ensure you have:

* [mise](https://mise.jdx.dev/), which installs every other tool at the version pinned in
  [`.mise/config.toml`](.mise/config.toml) and its lockfile;
* Git;
* Docker, only for the container image.

## Instructions for using portfolio

Get started with portfolio by installing the pinned tools.

### Install portfolio

1. Clone the repository and install the tools, packages, test browser and Git hooks.

    ```sh
    git clone https://github.com/gsuquet/portfolio
    cd portfolio
    mise trust
    mise install
    mise run setup
    ```

    `mise tasks` lists every task with what it does.

### Configure portfolio

1. Edit the files in `content/`:

    ```text
    content/profile/person.yaml       name, contact, skills, education, languages, LinkedIn summary
    content/profile/projects.yaml     projects
    content/profile/jobs/<job>.yaml   one job: facts, then its page, CV and LinkedIn text; the file name is its address
    content/pages/<page>.yaml         texts of one page
    content/maps/<map>.yaml           planes and boxes of one infrastructure map
    ```

    Each text has an `en` and an `fr` version. Where an answer is missing, write `gap: <question>` in place of the text.

    For the portrait, save `content/images/portrait.jpg`, then replace the gap under `photo` in
    `content/pages/about.yaml` with an `alt` text in both languages.

    The CV fits on one page. In each job:

    * `cvLines` is how many of its `cv` highlights the CV shows, from the top of the list;
    * stars mark a result in a highlight, such as `for *50+ repositories*`. Tools are marked by themselves;
    * `logo` names a file in `content/logos/employers/`, for the site and the CV. To change a logo, replace the SVG
      file. Without a logo, the CV shows the name. Set `logoFilled: true` for a logo with its own background, and
      stretch that background past the `viewBox` in the file: the site shows the logo on a tile of 136 by 48;
    * `website` is the address that the logo opens on the page of the job. On the Work page, the logo opens the page of the
      job.

    The logo of a tool is in `content/logos/tools/`, under the name of the tool: `argo-cd.svg` for Argo CD. A logo in
    `content/logos/services/` shows on the site but not on the CV, which has no room for each cloud service. A tool
    without a logo shows its name alone.

    `icon` names a file in `src/components/icons/`, from [Lucide](https://lucide.dev/icons/).

    `code` is the address of a repository. A job or a project that has one links to it.

2. For a tailored CV, create a file outside any Git repository. Every field but `language` is optional:

    ```yaml
    language: en
    title: Senior Platform Engineer
    summary: Two or three sentences for this application.
    phone: "+33 6 00 00 00 00"
    favour: [kubernetes, gitops]
    omit: [ci-cd-scope]
    ```

    `favour` puts the highlights with these tags first in each job, so they are the ones it shows. `omit` leaves out
    highlights by id, and the next one in the job takes the place. The tags and ids are in the `cv` part of each job. A
    job with `cvLines: 0` shows no highlight.

### Run portfolio

1. Work on the site, with a reload on each change. The CV links only answer in `preview`.

    ```sh
    mise run dev
    ```

    `/dev/` and `/fr/dev/` show every component, with the real content. They exist only here, never in the built site.

2. Build the site, the standard CVs and the link previews into `dist/`, then look at the result the way Cloudflare serves it.

    ```sh
    mise run build
    mise run preview
    ```

3. Print the LinkedIn text, with its length against LinkedIn's limits.

    ```sh
    mise run linkedin en
    ```

4. Print a tailored CV. The PDF is written beside the tailoring.

    ```sh
    mise run cv:tailor ~/applications/acme.yaml
    ```

5. Build the container image from the built site, and serve it on <http://localhost:8080>.

    ```sh
    mise run image
    mise run image:serve
    ```

6. List what is left to write before the site can go live.

    ```sh
    mise run release:check
    ```

### Deploy portfolio

Every check runs on pull requests. A merge to `main` runs [`deploy.yml`](.github/workflows/deploy.yml), which repeats only
`release:check`, then builds the site again and deploys it, once these steps are done by hand:

1. Create an empty Worker named `portfolio` in the Cloudflare dashboard.
2. Create a `production` environment in the repository settings, limited to `main`, with the secret
   `CLOUDFLARE_API_TOKEN`. The token needs to edit that Worker and nothing else.
3. Add the repository variables `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_DEPLOY` set to `true`.
4. After the first deployment, attach `gsuquet.com` to the `portfolio` Worker in Cloudflare.

Until `CLOUDFLARE_DEPLOY` is `true`, nothing is deployed.

Each version that `deploy.yml` deploys carries the commit it was built from as its tag, so Cloudflare can tell which
commit is live.

### Host portfolio elsewhere

The container image serves the same pages, security headers and not found pages as Cloudflare. It holds one static
program and the site: no shell, no package manager and no system library. It listens on port 8080 as user 65532 and needs
no capability, no writable file system and no outgoing network.

```sh
docker run --read-only --cap-drop ALL --security-opt no-new-privileges --publish 8080:8080 portfolio
```

On Kubernetes, this `securityContext` for the container meets the `restricted` standard:

```yaml
runAsNonRoot: true
readOnlyRootFilesystem: true
allowPrivilegeEscalation: false
capabilities:
  drop: [ALL]
seccompProfile:
  type: RuntimeDefault
```

Put it behind a proxy or a gateway that handles HTTPS and compression. `/` answers health checks.

To publish the image to `ghcr.io/gsuquet/portfolio` for amd64 and arm64 on each merge to `main`, set the repository
variable `PUBLISH_IMAGE` to `true`. Like the deployment, publishing also waits until nothing is left to write.
The visibility of the image is in the settings of the package.

### Troubleshoot portfolio

| Issue | Solution |
|---|---|
| The build stops with a file name and a field | That text is missing in one language, has a wrong format, or is not a known field. |
| `The CV in en takes 2 pages, and the limit is 1` | Shorten the summary, the title or the longest highlights, or lower `cvLines` in a job. |
| `cv:tailor` refuses to run | The tailoring is inside a Git repository, or the command runs in CI. Move the file elsewhere. |
| A style works in `dev` but not in `preview` | The security policy blocks inline `style` attributes: use a class. |
| `release` fails | `mise run release:check` lists what is left to write. |

## Contributing guidelines

Work on a branch: a hook refuses commits to `main`.

The code is a few modules, each with a small interface and its tests beside it:

```text
src/text/       both languages and gaps: the only reader of the texts in content/
src/profile/    the career in one language
src/cv/         the standard and tailored CVs
src/linkedin/   the LinkedIn text
src/social/     the image that a link to a page shows when it is shared
src/document/   HTML and fonts for what a browser prints: the CV and the link previews
src/map/        the infrastructure maps
src/page/       the frame of a page: addresses, header, footer, search engine tags, colours and type
src/components/ parts shared by pages
src/dev/        the development page that shows every component
src/pages/      one file per address, for both languages
src/commands/   what the mise tasks run
tests/          browser tests and Lighthouse on the built site
image/          the container image and its web server
deploy/         Wrangler and its configuration, with their own lockfile
assets/         the logo at the top of this page
```

Run the checks that [`ci.yml`](.github/workflows/ci.yml) runs on each pull request:

```sh
pre-commit run --all-files
mise run release:check
mise run test
mise run build
mise run test:site
mise run lighthouse
mise run image
mise run image:scan
mise run image:test
```

`lighthouse` fails below 100 for accessibility, best practices and search, and below 95 for performance, which varies
between runs: a page below 95 is measured twice more, and the median counts. It writes a report for each page to
`lighthouse-report/`, and CI keeps them as the `lighthouse` artifact.

Use conventional commits and squash pull requests.

## Additional documentation

* [Glossary](GLOSSARY.md): the words used in the code.
* [Decisions](docs/adr/): choices that would surprise a later reader.

## How to get help

* [portfolio issues](https://github.com/gsuquet/portfolio/issues)

## Terms of use

The code is licensed under the [MIT license](LICENSE). The texts in `content/`, the CVs made from them and any photo are
not: [all rights are reserved](content/LICENSE.md). The icons in `src/components/icons/` are from Lucide, under the
[ISC license](src/components/icons/LICENSE), and logos belong to their owners.
