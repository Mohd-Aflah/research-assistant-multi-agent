# Multi-Agent Research Assistant: documentation

## Files

| File | Purpose |
|---|---|
| `src/research.js` | Planner, researchers, numbering and writer |
| `public/check.js` | The source check, used by the server and the page |
| `src/files.js` | Hands out the files in `public/` and nothing else |
| `src/local.js` | Talks to the local model, checks its replies, and chooses between it and Claude |
| `src/research-local.js` | The same research in smaller steps, for the local model |
| `src/sources.js` | Fetches pages from Wikipedia and arXiv |
| `src/server.js` | Local web server |
| `public/app.js` | The page |
| `public/example.js` | The made-up run |
| `public/kit/` | Shared frame, typeface and icons |
| `site/` | Menu, address and chapters of the site, and `build.mjs`, which writes the documentation pages |
| `docs/PAPER.md` | The research paper: question, method, data, results, limits and references |
| `standin/` | A stand-in for Ollama, used by the tests |
| `test/` | Tests |
| `research/` | Mistakes planted in made-up and recorded text, to test the source check (`check.mjs`), and the results |

## Settings

| Variable | Meaning | Default |
|---|---|---|
| `AI` | `local` or `claude`. Without it, the local model answers when Claude has no key or sign-in and Ollama is running | none |
| `LOCAL_MODEL` | Local model to use, by its name in the [Ollama library](https://ollama.com/library) | `ministral-3:3b` |
| `LOCAL_CONTEXT` | How much text the local model can hold, in tokens (parts of words). More needs more memory | `8192` |
| `CONTACT` | An address that is given to Wikipedia and arXiv, see Free sources | none |
| `ANTHROPIC_API_KEY` | Your API key, if you do not use `ant auth login` | none |
| `MODEL` | Claude model to use | `claude-opus-5-6` |
| `PORT` | Port to listen on | `3000` |

In Bash, write a setting before the command: `AI=local npm start`. In PowerShell, use `$env:AI = 'local'; npm start`.

## The local model

`src/local.js` talks to [Ollama](https://docs.ollama.com/api) at `http://127.0.0.1:11434`, on the same computer. Only the search words go out, to Wikipedia and arXiv, and with your own files nothing does.

- Ollama is given the form that the reply must have. The program checks each reply against that form again, asks once more when it does not fit, and then gives up with a message
- A reply that was cut off, or that stopped before its last line, is not shown as complete
- Text that is too long is refused, not shortened without a word. An older Ollama may not know this setting
- Models that run on Ollama's own servers are refused, because your text would leave the computer
- Stopping or closing the page ends the request to Ollama

These paths were tested only against `standin/ollama.js`, a small stand-in that holds no model. The app has not yet been run with a real Ollama, and the quality of the replies has not been measured.

## Free sources

For each question the program fetches the openings of three Wikipedia articles, the whole text of the first, and the summaries of three arXiv papers. It keeps to the rules of both:

- One request at a time to each site. Answers are kept in memory, so the same page is seldom asked for twice
- [arXiv](https://info.arxiv.org/help/api/tou.html) asks for three seconds between requests
- [Wikipedia](https://www.mediawiki.org/wiki/API:Etiquette) allows few requests a minute to a program that gives no contact address, so the app waits six and a half seconds between them
- The app calls itself `local-research-bot` and sends nothing about you. If you set `CONTACT` to an address of yours, both sites receive it, and the wait for Wikipedia becomes one second
- When a site asks for fewer requests, the app stops asking for as long as it says

Instead of these you can choose up to ten of your own text files, 2 MB together.

## Steps with the local model

| Step | Who does it |
|---|---|
| Two or three questions with search words | Model |
| Fetch the pages, cut them into sentences and choose up to 24 that fit the question | Program |
| Point at up to four sentences by number and say each in its own words | Model |
| Copy the words of each sentence, check them against the page, and drop numbers that do not exist | Program |
| Use the words of the source when the model's own sentence holds a figure that the source does not | Program |
| One short paragraph for each question, and a short answer | Model |
| Source numbers, source check and the part on what is missing | Program |

## What a report costs

With the local model a report costs nothing but electricity and time. With Claude:

| Step | Model calls | Web searches |
|---|---|---|
| Plan | 1 | none |
| Research, for each of 1 to 5 questions | 1, up to 5 when a long search pauses | up to 5 in each call |
| Write | 1 | none |

Both are billed to your own API account. To spend less, lower `max_uses` in `src/research.js`, which limits the searches in one call. The source check costs nothing.

## Messages from the server

`GET /api/ai` says who answers: `kind` (`local` or `claude`), `model`, and `problem` when something is missing.

`POST /api/research` with `{"topic":"..."}` returns one JSON object per line. For the local model, `files` can hold your own texts as `[{"name":"...","text":"..."}]`.

| Key | Meaning |
|---|---|
| `plan` | Title and questions |
| `search` | A researcher searched for something |
| `found` | A researcher finished or failed |
| `sources` | Numbered list of pages |
| `text` | Next piece of the report |
| `done` | Full report, citation numbers that matched no source, and `dropped`, the facts the local model could not show in a source |
| `error` | What went wrong |

Stop, or closing the page, ends the research.

## Source check

`check()` in `public/check.js` uses no model. It splits the report into sentences, leaving out headings and the last section on what is uncertain. A sentence counts as sourced when it names a real source number. Each figure in a sourced sentence is then looked for in the text quoted from that same source, by the search tool or by the program. Sentences with no source, or with a figure that was not found, are listed for you to look at again.

## How sources get their numbers

The search tool, or the program with the local model, says which page each part of the notes came from. `number()` in `src/research.js` gives every page one number, shared between researchers, and puts it into the notes. The writer sees only those notes. A number in the report that belongs to no page is removed and reported, so a source cannot be made up.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah
