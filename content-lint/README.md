# content-lint

Shared, dependency-free content-style checks for ScanGov site pull requests. Enforces the deterministic subset of the `content-style` skill ([ScanGov/skills](https://github.com/ScanGov/skills)): sentence-case headings, no quote marks in headings, acronym-first-use (a full form in parentheses, `<abbr title>` or `{% abbr %}`; full forms come from `_data/abbreviations.json`), gov-only terminology (citizens/government services/government records), vague link text ("here", "learn more", "read more") and a `meta refresh` delay above 0 block the PR. Oxford comma, table markup, `<ol>` usage, a reading level above grade 9 (Automated Readability Index, measured like ramp-check), a glossary word whose first use isn't linked, passive voice, bare URLs as link text, two links with the same text going to different places, and more than 300 words with no heading are reported as warnings — they're heuristic and can false-positive (e.g. Oxford comma can't tell a real 3-item series from a 2-word compound sharing a list slot; whether an `<ol>` is truly sequential needs human judgment).

## Usage

```sh
node check-content.js content/index.html content/about.md
```

Exits `1` if any `error`-severity violation is found; `warn`-severity findings print but don't fail the run.

Left out of the checks:

- Comments (`{# #}`, `{% comment %}`, `<!-- -->`) and scripts, which never show on the page.
- Other people's words: text in `<cite>` or `<q>`, and the text of a link to another site's PDF, Word, Excel or PowerPoint file (the file's own title).
- A whole file with `contentLint: false` in its front matter. Use it only for a word-for-word copy of someone else's document, such as the county files on reports.scangov.com.

## Message lint

`check-messages.js` is the deploy-blocking message check from the `messages` skill (ScanGov/skills, ui-components plugin). It checks the repo's own `messages.json` and scans every `.js`, `.mjs`, `.html` and `.njk` file for message problems: browser popups, spinners other than the compact disc (CD) icon, hand-built message markup, `role="alert"` on callouts, unknown message keys, messages in the URL, and raw error text.

```sh
node check-messages.js                    # check the repo in the current folder
node check-messages.js --prune-baseline   # take fixed problems off the list
node check-messages.js --init-baseline    # write the list, only when none exists
```

Each repo lists its old problems in `message-lint-baseline.json`. Only problems not on the list fail, and a fixed problem still on the list fails too, so the list only shrinks. Sites run it through `.github/workflows/message-lint.yml`, pinned to the `message-lint-v1` tag, and every deploy waits for it. my.scangov.com keeps a copy at `scripts/check-messages.cjs`.

## Used by

Each site's `.github/workflows/content-lint.yml` checks out this repo alongside its own and runs this script against the PR's changed `content/`, `_includes/`, and `*.md` files.
