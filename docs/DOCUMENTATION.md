# Multi-Agent Research Assistant: documentation

## Files

| File | Purpose |
|---|---|
| `src/research.js` | Planner, researchers, numbering and writer |
| `public/check.js` | The source check, used by the server and the page |
| `src/files.js` | Hands out the files in `public/` and nothing else |
| `src/server.js` | Local web server |
| `public/app.js` | The page |
| `public/example.js` | The made-up run |
| `public/kit/` | Shared frame, typeface and icons |
| `site/` | Menu, address and chapters of the site, and `build.mjs`, which writes the documentation pages |
| `test/` | Tests |

## Settings

| Variable | Meaning | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Your API key, if you do not use `ant auth login` | none |
| `MODEL` | Model to use | `claude-opus-5-6` |
| `PORT` | Port to listen on | `3000` |

## What a report costs

| Step | Model calls | Web searches |
|---|---|---|
| Plan | 1 | none |
| Research, for each of 1 to 5 questions | 1, up to 5 when a long search pauses | up to 5 in each call |
| Write | 1 | none |

Both are billed to your own API account. To spend less, lower `max_uses` in `src/research.js`, which limits the searches in one call. The source check costs nothing.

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

`check()` in `public/check.js` uses no model. It splits the report into sentences, leaving out headings and the last section on what is uncertain. A sentence counts as sourced when it names a real source number. Each figure in a sourced sentence is then looked for in the text that the search tool quoted from that same source. Sentences with no source, or with a figure that was not found, are listed for you to look at again.

## How sources get their numbers

The search tool says which page each part of the notes came from. `number()` in `src/research.js` gives every page one number, shared between researchers, and puts it into the notes. The writer sees only those notes. A number in the report that belongs to no page is removed and reported, so a source cannot be made up.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
