# Multi-Agent Research Assistant

Type a topic. One AI agent plans the questions, several research the web at the same time, and one writes a report with numbered sources. A program then checks every sentence and figure against the source it names.

**Live:** https://research.aflah.xyz/ · **Documentation:** https://research.aflah.xyz/documentation/

![A made-up run with its sources](docs/pictures/write.png)

| A report with planted mistakes, checked | The agents, dark theme | Documentation in the site |
|---|---|---|
| ![A report with planted mistakes, checked](docs/pictures/check.png) | ![The agents, dark theme](docs/pictures/agents-dark.png) | ![Documentation in the site](docs/pictures/documentation.png) |

## Features

- Three to five researchers working in parallel, each shown on its own card
- Numbered citations taken from the pages the search tool cited
- Citation numbers that match no source are removed and reported
- Check any report yourself: paste it with its sources and see which sentences to look at again. This needs no AI
- A source check after each report: how many sentences name a source, and whether each figure appears in the text quoted from it
- One failed researcher does not stop the report, and the report says so
- Save as Markdown, or print

## Run it

The [public page](https://research.aflah.xyz/) shows a made-up run and has the source check for your own text.

To research a topic, run it on your computer. You need Node.js 20 or newer and a Claude API account with web search turned on.

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start
```

Then open http://localhost:3000.

## Test it

```bash
npm test
```

The tests use a stand-in for the Claude API, so they cost nothing. They check the program, not the quality of real reports.

## How it works

![Architecture of Multi-Agent Research Assistant](docs/architecture.svg)

The planner returns a title and questions. Each researcher searches the web and writes notes. The program, not the model, numbers the cited pages. The writer sees only those notes and numbers.

## Limits

- The example run, its city and its sources are made up
- Reports can be wrong or miss things. Open the sources before relying on them
- A citation shows where a claim was drawn from, not that the claim is right
- The source check is an automatic comparison of figures and citation numbers. It does not check meaning, and search results quote only part of a page, so a figure it cannot find may still be right
- Each report uses several model calls and up to five searches per researcher, all billed to your API account
- Your topic is sent to Anthropic's API and used for web searches
- The default model, Claude Opus 5.6, needs 30-day data retention on the API account
- For use on your own computer. It has no sign-in, so do not put it on a public server

## Documentation

| Page | What it answers |
|---|---|
| [Overview](https://research.aflah.xyz/documentation/overview/) | From one topic to a report you can check. |
| [Run it](https://research.aflah.xyz/documentation/run/) | Use the check on the public page, or run the agents on your computer. |
| [Source check](https://research.aflah.xyz/documentation/source-check/) | How sentences and figures are compared with their sources, without a model. |
| [Code and tests](https://research.aflah.xyz/documentation/code/) | Where everything is, and what the tests cover. |
| [Limits](https://research.aflah.xyz/documentation/limits/) | What it cannot promise, and what is sent where. |

The pages are built from this file and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) by `node site/build.mjs`, and the tests fail when they are out of date.

## Credits

- Typeface [Public Sans](https://github.com/uswds/public-sans), SIL Open Font Licence, and icons from [Phosphor](https://phosphoricons.com), MIT
- AI model and web search: [Claude API](https://platform.claude.com/docs) by Anthropic

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
