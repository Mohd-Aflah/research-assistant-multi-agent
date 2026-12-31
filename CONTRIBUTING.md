# Contributing

Thank you for helping. This page lists the commands that are used to work on this project.

## Set up

You need [Node.js 20 or newer](https://nodejs.org). The tests on GitHub run on Node.js 22.

```bash
npm ci --ignore-scripts
```

This installs the exact packages in `package-lock.json`. `npm install` works too.

## Test

```bash
npm test
```

The tests use stand-ins for Ollama and for the Claude API. They need no model, no API key and no internet. A new test must keep to that: never call a real model.

## Documentation pages

The pages in `public/documentation/` are built from `README.md` and `docs/`. After a change to those files, build the pages again and commit them:

```bash
npm run site
```

To see whether the pages are up to date without writing anything:

```bash
npm run site -- --check
```

GitHub runs this check and the tests on every push and pull request.

## The measurement

```bash
node research/check.mjs
```

This plants mistakes in recorded text and writes `research/results.json`. Run it after a change to `public/check.js` or to `proved()` in `src/research-local.js`. If the file changes, the numbers in `docs/PAPER.md` must change with it.

## Style

- There is no lint command. `.prettierrc` holds the format: single quotes and lines of up to 120 characters.
- Plain words and short sentences, in the code comments and in the documentation.
- Everything in `public/` is the live site. It is published when a change reaches `main`.

## Pull requests

- Keep one change to one pull request.
- For a defect, add a test that fails without your change.
- Add a line to `CHANGELOG.md` under "Unreleased".

For a security problem, do not open a public issue. See [SECURITY.md](SECURITY.md).
