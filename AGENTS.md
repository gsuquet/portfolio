# AGENTS.md

Read [`README.md`](README.md), [`GLOSSARY.md`](GLOSSARY.md) and [`docs/adr/`](docs/adr/) before structural changes.

## Rules for agents

* No comments: a comment that seems needed means the design is wrong. Only `# vX.Y.Z` pin comments and tool
  directives stay.
* Never invent Gabriel's history, figures or results. Mark what is missing with `gap: <question>` in `content/`.
* French you write stays `frenchReviewed: false`. Only Gabriel sets it to `true`.
* Public repository: never write a phone number, a postal address or a tailoring. Use `+33 6 00 00 00 00` in tests.
* Employer and client names, and words such as "work" and "personal project", belong in `content/` because this is
  Gabriel's public career. Everywhere else, use them only where a test needs them.
* Never deploy, never push an image, and never run `wrangler` with an account: `mise run preview` is local.
* Pin every tool in mise (with lockfile), every npm package exactly, every base image by digest, and every GitHub
  Action by commit SHA with a version comment. Install scripts stay off.
* Conventional commits; pre-commit hooks must pass, never `--no-verify`.
