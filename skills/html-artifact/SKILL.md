---
name: "html-artifact"
description: 'Create offline HTML reading pages with Paper and Box themes, a table of contents, a glossary, and reading settings. Use for guides, catalogs, and PRD/RFC maps when the user requests a paper-themed artifact, "tema papel", or /tema-papel.'
---

# Reading pages

Use facts, numbers, and examples from the supplied sources. Choose the requested **document language** independently of the conversation language. Read only its writing guide: [Brazilian Portuguese](references/writing/pt-BR.md) or [US English](references/writing/en-US.md). Existing inputs default to Brazilian Portuguese.

## Generate a page

Use the template’s local font stacks throughout the page. For sans-serif text, prioritize San Francisco via the Apple system font and SF Pro family names. For serif text, use `ui-serif, "New York", "Source Serif", Georgia, serif` in that order. Omit embedded or remote fonts.

1. Supply the six content fields below. Set the optional `LANGUAGE` to `en-US` or `pt-BR`. Write the article, glossary entries, captions, accessible names, and any custom controls in that language. The generator supplies the built-in interface labels.

   ```json
   {
     "LANGUAGE": "en-US",
     "TITLE": "Page title",
     "TYPE_AND_DATE": "Document type and date",
     "INTRO": "Opening paragraph.",
     "SECTIONS_HTML": "<section><h2>Topic</h2><p>Article text.</p></section>",
     "SOURCES_HTML": "<p>Source links and dates.</p>",
     "GLOSSARY_JSON": {}
   }
   ```

2. Use plain text for the title, type and date, and opening. In HTML fragments, write the markup and escape source text. Give each main section a direct `h2` child. The contents list uses headings from `h2` to `h6`. Keep existing IDs. Use `strong` for emphasis, `figcaption` for captions, and `class="detail"` for supporting text.
3. Read the guides your page needs: [code](references/code.md), [diagrams](references/diagrams.md), [tables and cards](references/tables-and-cards.md), [formulas](references/formulas.md), or [charts](references/charts.md). For catalogs with about 20 entries or more, see [search](references/search.md).
4. Define abbreviations and technical terms readers need. Use the article’s spelling as the glossary key. Each entry has a full name (`x`), a contextual definition (`d`), and a source (`s`). Use an empty object if no terms need definitions.
5. Run `node <skill-directory>/scripts/generate.cjs content.json page.html` and deliver the HTML. In a text-only chat, request the [template](templates/artifact.html) and the matching interface dictionary ([pt-BR](locales/pt-BR.json) or [en-US](locales/en-US.json)). Fill the content and language fields. Replace each `{{ui.key}}` with its dictionary value. Escape plain text and labels for HTML, and encode `<` as `\u003c` in embedded JSON.

## Check the page

Verify sources, dates, links, and figure labels. Open the file offline, activate a glossary term if present, and check light, dark, and system modes. In a text-only chat, verify the fields and definitions and report that browser interactions remain untested.
