// A made-up run about a made-up city, in the same messages the server sends. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { check } from './check.js';
export const TOPIC = 'Did free buses in Norhaven cut car traffic?';
const page = (path, title, quote) => ({ url: `https://${path}`, title, quote }),
  questions = ['How did bus use change after fares ended?', 'What happened to car traffic?', 'What does the scheme cost, and who pays?'];
export const SOURCES = [
  page('transport.norhaven.example/annual-2025', 'Norhaven Transport, annual report 2025', 'Boardings rose from 8.4 million in 2023 to 11.1 million in 2025. Evening boardings grew fastest.'),
  page('stats.norhaven.example/traffic', 'City traffic counts, 2023 to 2025', 'Counted car trips into the centre fell by 3% between 2023 and 2025. Counts outside the centre did not change.'),
  page('university.example/norhaven-survey', 'Who took the free bus? A rider survey', 'Of 1,240 riders asked, 41% would have walked or cycled and 18% would have driven.'),
  page('council.norhaven.example/budget-2025', 'Council budget 2025', 'Ending fares costs 6.2 million a year, paid from parking charges and the general fund.'),
];
export const REPORT = `Bus use rose strongly after Norhaven ended fares, but car traffic fell only a little [1][2]. Boardings grew from 8.4 million in 2023 to 11.1 million in 2025 [1].

## Who switched
Most new riders did not come from cars [3]. In a survey of 1,240 riders, 41% would have walked or cycled and 18% would have driven [3].

## Traffic
Counted car trips into the centre fell by 3% [2]. Outside the centre the counts did not change [2].

## Cost
Ending fares costs 6.2 million a year [4]. The money comes from parking charges and the general fund [4].

## What is uncertain
Road works in 2024 may have changed the counts. No study compares Norhaven with a similar city that kept its fares.`;
const quotes = SOURCES.map((s) => s.quote);
export const RUN = [
  { plan: { title: 'Free buses and car traffic in Norhaven', questions } },
  { search: { i: 0, query: 'Norhaven bus boardings 2023 2025' } },
  { search: { i: 1, query: 'Norhaven city centre traffic counts' } },
  { search: { i: 2, query: 'Norhaven council budget free buses' } },
  { found: { i: 2, pages: 1 } },
  { found: { i: 0, pages: 2 } },
  { found: { i: 1, pages: 1 } },
  { sources: SOURCES.map(({ url, title }) => ({ url, title })) },
  { done: { report: REPORT, title: 'Free buses and car traffic in Norhaven', bad: [], cutOff: false, check: check(REPORT, quotes) } },
];
/** The same report after someone changed one figure, dropped a source and invented another. */
export const TAMPERED = REPORT.replace('fell by 3%', 'fell by 30%').replace('a year [4]. The', 'a year [9]. The').replace('18% would have driven [3]', '81% would have driven [3]');
