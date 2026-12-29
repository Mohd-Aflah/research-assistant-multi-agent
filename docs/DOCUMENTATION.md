# Multi-Agent Research Assistant: documentation

## Files

| File | Purpose |
|---|---|
| `src/research.js` | Planner, researchers, numbering and writer |
| `src/check.js` | The source check |
| `src/server.js` | Local web server |
| `public/` | The page |
| `test/` | Tests |

## Settings

| Variable | Meaning | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Your API key, if you do not use `ant auth login` | none |
| `MODEL` | Model to use | `claude-opus-5-6` |
| `PORT` | Port to listen on | `3000` |

To spend less, lower `max_uses` in `src/research.js`, which limits searches per researcher.

## Messages from the server

`POST /api/research` with `{"topic":"..."}` returns one JSON object per line:

| Key | Meaning |
|---|---|
| `plan` | Title and questions |
| `search` | A researcher searched for something |
| `found` | A researcher finished or failed |
| `sources` | Numbered list of pages |
| `text` | Next piece of the report |
| `done` | Full report, and citation numbers that matched no source |
| `error` | What went wrong |

Closing the page stops the research.

## Source check

`check()` in `src/check.js` uses no model. It splits the report into sentences, leaving out headings and the last section on what is uncertain. A sentence counts as sourced when it names a real source number. Each figure in a sourced sentence is then looked for in the text that the search tool quoted from that same source. Sentences with no source, or with a figure that was not found, are listed for you to look at again.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
