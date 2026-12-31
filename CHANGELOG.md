# Changelog

All notable changes to this project are listed here. The form follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The project has no numbered releases yet. Earlier changes are listed by the date of their commit, taken from `git log`.

## [Unreleased]

### Fixed

- Source check: a source number that follows a closing quotation mark or bracket, as in `"... 40 streets." [1]`, now stays with its sentence. Before, the sentence was listed as "No source named" and the next sentence was counted as sourced.
- Source check: a line that holds only source numbers is no longer counted as a sentence.

### Added

- Tests for the source check: figures that are part of a larger figure, figures next to a sign or unit, source numbers that are not figures, and sentences with two sources.
- Tests for the plan (at most five questions, empty or cut-off plans, a refusal), for notes that cite no page, and for the quotes that the source check receives.
- A test that the server refuses requests from another host or another site, and topics that are too short or too long.
- `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md`.

## 2026-12-31

### Added

- Research for free with a local model, Wikipedia and arXiv, or your own text files (`14c3672`).
- A research paper about this project, linked from the documentation (`02f9c6b`).

### Changed

- The project has its own look and new pictures (`8d2cfa3`).
- Two patterns and background calls are written more explicitly (`2a86874`).

## 2026-12-30

### Added

- The assistant is published as a site with a made-up run, a source check for any report, and its documentation inside (`fc0ce77`).

### Changed

- Generated documentation pages are left out of the search for repeated code (`9b94ea8`).

## 2026-12-29

### Added

- The report is checked against what its sources say (`71e6dfb`).
- The tests run on every push (`617d2c6`).

### Changed

- The code is formatted (`617d2c6`).
- Test packages are installed without running their scripts (`5f47f34`).

## 2026-12-28

### Added

- Multi-agent research assistant with numbered sources (`7cde21c`).
- A message that explains what to do when no API key is set (`7f32964`).
