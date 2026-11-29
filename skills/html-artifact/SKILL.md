---
name: "html-artifact"
description: 'Reading page: one offline HTML file for long-form material read in order or looked up, such as guides, reports, PRD or RFC maps, glossaries, and searchable catalogs. Use when the user wants long text turned into a page to read or share, or asks for "tema papel". Dashboards, apps, and decks belong to other tools.'
---

# Reading pages

Every number, date, name, and claim in the article traces to the supplied sources.

## 1. Choose the language

Use the language the user names. If they name none, use the language they wrote the request in, whatever the language of the sources. Set `language` to `pt-BR` or `en-US`, and read only its writing guide: [pt-BR](references/writing/pt-BR.md) or [en-US](references/writing/en-US.md). Write the article, glossary, captions, accessible names, and search placeholder in that language. The generator supplies the interface labels.

## 2. Start from an example

Copy the structure of the closest example:

- [guide.pt-BR.json](examples/guide.pt-BR.json): an RFC map with a callout, flow diagram, table with tags, bar chart, formula, code block, toggle checklist, cards, and glossary.
- [catalog.en-US.json](examples/catalog.en-US.json): a catalog of 23 entries with the built-in search and a category filter.

| Field | Content |
| --- | --- |
| `title`, `typeAndDate`, `intro` | Plain text. The generator escapes it. |
| `introHtml` | Optional. Replaces `intro` when the opening needs markup, such as one `<strong>` sentence. |
| `sectionsHtml`, `sourcesHtml` | HTML as one string, or a list of lines joined with line breaks. Escape source text inside it. |
| `glossary` | See [Glossary](#glossary). |

## 3. Write the sections

Wrap each main topic in `<section>` and open it with an `<h2>`. Keep existing IDs. Use `strong` for emphasis, `.key` for a section’s one main point, `figcaption` for captions, and `class="detail"` for supporting text. The page stands alone: keep web links, and turn repository-relative links and local file paths into plain text or `code`.

Read only the guides the page needs: [diagrams](references/diagrams.md), [charts](references/charts.md), [tables and cards](references/tables-and-cards.md), [formulas](references/formulas.md), [code](references/code.md), [toggles](references/toggles.md), and the [palette](references/palette.md). For reference pages of about 20 entries or more, add the built-in [search](references/search.md).

### Glossary

Give every abbreviation and technical term a reader may not know an entry: `{ "term": { "x": "full name", "d": "definition in context", "s": "source" } }`. The key is the term exactly as the article spells it. Abbreviations in capitals are marked at every use; other terms once per section. Use `{}` when no term needs one.

When the sources use a term without defining it, the entry may define it from general knowledge, and `s` then says so. On a page that is itself a glossary, the cards are the entries, and `glossary` holds only other terms.

## 4. Generate

```bash
node <skill-directory>/scripts/generate.cjs content.json page.html
```

Run it until it prints no `warning:` lines. Save the page with a short descriptive name, such as `rfc-session-cache.html`, in the user’s working folder, with its content file beside it. Publish it if the session can publish HTML artifacts; otherwise give the user its path. Without Node, follow [text-only chats](references/text-only.md).

## 5. Check

```bash
node <skill-directory>/scripts/check.cjs page.html --screenshots <dir>
```

Run it until every line is `PASS`. If it reports Playwright missing, ask the user before installing what it names, or use the browser route below. In the screenshots, every figure is legible and no labels overlap, in Paper light and Box dark. Then compare the page against the sources, item by item, until every number, date, name, and link matches.

Without Node or Playwright, run the same checks in a browser you control. Open the page, run the whole of [check-page.js](scripts/check-page.js) in it, and fix every `FAIL` in the `lines` it returns. Then resize the window to about 375 px, run `htmlArtifactCheck({ only: ['narrow'] })`, and look at Paper light and Box dark yourself. If the browser tool will not run scripts on a local file, serve the folder over http first, for example with `python3 -m http.server`. Report any check you could not run.
