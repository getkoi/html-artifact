# Search and filters

## When to use search

Use search for reference pages with about 20 or more entries readers look up by name, such as glossaries, catalogs, indicator lists, or FAQs. For a short list or a guide read in sequence, use the table of contents and the browser’s Find command. Add a category filter only when entries already have tags and there are more than three categories.

## Behavior

- Put a sticky `.search` bar just before the first group of entries. Use `top:0`, `var(--color-page-background)`, and a bottom border.
- During a search, hide the article sections and show one ranked list below the bar. Scroll to the start of the results with `behavior: 'instant'` after each search.
- Rank matches in the item name first, then the formula or definition, then supporting text. Keep document order for ties. Exclude cautionary text or negative mentions that would produce unrelated matches.
- Match at the start of words. For Portuguese and English, ignore case and accents and match terms up to three letters as whole words. Require every query term to match. Adapt word boundaries and case handling when adding languages.
- Use `role="status"` for the count and query. Localize the result count, singular and plural forms, and empty state. If nothing matches, suggest another word, abbreviation, or category.
- Show the clear button only during an active search. Escape clears it too. Restore the sections and scroll back to the bar.
- Listen for `artifact:navigate` on `nav.toc`. The event exposes `detail.heading` and `detail.section`. Clear filters and restore sections synchronously so focus and scrolling reach the destination.
- Clone result cards with `cloneNode(true)`. Keep glossary events delegated to the document so they work on clones.

## Appearance

The template applies `--control-target-size` and `--radius-control` to controls inside `.search`. Use `var(--font-size-input)`, `var(--color-border-subtle)`, and `var(--color-surface-raised)` for text size, border, and background. Style the select with `appearance:none` and a CSS arrow so it aligns with the field.

On narrow screens, put the field on the first row and the filter, count, and clear button below. Use a short placeholder with real terms from the page.

## Test search

Start halfway down the page. In a headless browser, try a short abbreviation, an accented word without its accent where appropriate, a category, and an absent term. Check the first result is visible, ranking and counts make sense, and clearing restores the page. Repeat at 420 px.
