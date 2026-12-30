# Multi-Agent Research Assistant

Type a topic. One AI agent plans the questions, several research the web at the same time, and one writes a report with numbered sources. A program then checks every sentence and figure against the source it names.

**Live:** https://research.aflah.xyz/ · **Documentation:** https://research.aflah.xyz/documentation/ · **Paper:** [docs/PAPER.md](docs/PAPER.md)

![A made-up run with its sources](docs/pictures/write.png)

| A report with planted mistakes, checked | The agents, dark theme | Documentation in the site |
|---|---|---|
| ![A report with planted mistakes, checked](docs/pictures/check.png) | ![The agents, dark theme](docs/pictures/agents-dark.png) | ![Documentation in the site](docs/pictures/documentation.png) |

## Features

- A free model on your own computer, or Claude, which is paid
- With Claude: three to five researchers search the web in parallel, each shown on its own card
- With the free model: two or three questions, one after the other, from Wikipedia and arXiv or from your own text files
- Numbered citations taken from the pages the program or the search tool found
- Citation numbers that match no source are removed and reported
- Check any report yourself: paste it with its sources and see which sentences to look at again. This needs no AI
- A source check after each report: how many sentences name a source, and whether each figure appears in the text quoted from it
- One failed researcher does not stop the report, and the report says so
- Save as Markdown, or print

## Run it

The [public page](https://research.aflah.xyz/) shows a made-up run and has the source check for your own text. To research a topic, run it on your computer.

The free way does the research with a language model on your own computer. It needs no account and no payment. Install [Node.js 20 or newer](https://nodejs.org) and [Ollama](https://ollama.com), then:

```bash
ollama pull ministral-3:3b
npm install
npm start
```

Then open http://localhost:3000. The page says which AI answers.

[Ministral 3 3B](https://ollama.com/library/ministral-3:3b) is a 3.0 GB download under the Apache 2.0 licence and needs Ollama 0.13.1 or newer. It was chosen as small enough for a laptop with 8 GB of memory, but that has not been tried. Small models are weaker than Claude. How good this one is here has not been measured.

The local model takes its facts from Wikipedia and arXiv, which are free and need no account, or from text files that you choose. One report can take many minutes.

### With Claude, which is paid

You need a Claude API account with web search turned on.

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start
```

Once a key or sign-in is found, Claude answers and your account is billed. Start the app with `AI=local` to keep to the free model.

## Test it

```bash
npm test
```

The tests use stand-ins for Ollama and for the Claude API, so they need no model and cost nothing. They check the program, not the quality of real reports.

## How it works

![Architecture of Multi-Agent Research Assistant](docs/architecture.svg)

The planner returns a title and questions. With Claude, each researcher searches the web and writes notes. The program, not the model, numbers the cited pages. The writer sees only those notes and numbers. The local model works in smaller steps: the program fetches the pages and numbers their sentences, the model picks the ones that help, and the program copies the words of each one.

## Limits

- The example run, its city and its sources are made up
- Reports can be wrong or miss things. Open the sources before relying on them
- A citation shows where a claim was drawn from, not that the claim is right
- The source check is an automatic comparison of figures and citation numbers. It does not check meaning, and search results quote only part of a page, so a figure it cannot find may still be right
- Small local models are weaker than Claude and make more mistakes. The free way was tested only against a stand-in for Ollama, not with a real model, and its quality has not been measured
- A local model needs a few GB of memory and can take minutes for one answer
- With the local model, the search words it writes about your topic go to Wikipedia and arXiv. With your own files, nothing leaves the computer
- Wikipedia is written by volunteers, and many arXiv papers have not been reviewed. Only the English Wikipedia and the summaries of papers are read, not the papers
- With Claude, each report uses several model calls and up to five searches per researcher, all billed to your API account. Your topic is sent to Anthropic's API and used for web searches
- The default Claude model, Claude Opus 5.6, needs 30-day data retention on the API account
- For use on your own computer. It has no sign-in, so do not put it on a public server

## Documentation

| Page | What it answers |
|---|---|
| [Overview](https://research.aflah.xyz/documentation/overview/) | From one topic to a report you can check. |
| [Run it](https://research.aflah.xyz/documentation/run/) | Use the check on the public page, or run the agents on your computer. |
| [Source check](https://research.aflah.xyz/documentation/source-check/) | How sentences and figures are compared with their sources, without a model. |
| [Code and tests](https://research.aflah.xyz/documentation/code/) | Where everything is, and what the tests cover. |
| [Limits](https://research.aflah.xyz/documentation/limits/) | What it cannot promise, and what is sent where. |
| [Research paper](https://research.aflah.xyz/documentation/paper/) | Question, method, data, results, failures and references. |

The pages are built from this file and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) by `node site/build.mjs`, and the tests fail when they are out of date.

## Credits

- Typeface [Public Sans](https://github.com/uswds/public-sans), SIL Open Font Licence, and icons from [Phosphor](https://phosphoricons.com), MIT
- Free local model: [Ollama](https://github.com/ollama/ollama), MIT Licence, with [Ministral 3 3B](https://ollama.com/library/ministral-3:3b) by Mistral AI, Apache 2.0. Neither is included here
- Free sources: [Wikipedia](https://www.wikipedia.org), whose text is under CC BY-SA 4.0, and [arXiv](https://arxiv.org). Thank you to arXiv for use of its open access interoperability. Neither supports or has checked this project
- The samples in `test/samples` name their own sources and licences
- Paid AI model and web search: [Claude API](https://platform.claude.com/docs) by Anthropic

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.
