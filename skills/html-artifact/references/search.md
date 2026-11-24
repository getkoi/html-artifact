# Search and filters

Search suits pages readers look up by name, such as glossaries, catalogs, indicator lists, or FAQs. A guide read in order relies on the contents list instead.

## Add the built-in search

The template ships the search. Write two things in `sectionsHtml`:

1. One empty bar just before the first group of entries. Give it a short placeholder with real terms from the page.

   ```html
   <div class="search" data-search data-placeholder="Try 404, redirect, or cache"></div>
   ```

2. A `data-entry` attribute on each entry. Use block elements such as `.card`, `article`, or `div`, not table rows.

   ```html
   <div class="card" data-entry data-name="404 Not Found" data-category="4xx Client error">
     <h4>404 Not Found</h4>
     <p data-def>The server has no resource at this URL.</p>
   </div>
   ```

| Attribute | Effect |
| --- | --- |
| `data-name` | Name used for ranking. Without it, the first `h3`–`h6`, `dt`, `.k`, or `strong` in the entry. |
| `data-def` | On child elements: the definition. It ranks below the name. |
| `data-category` | Category for the filter. The filter appears only with more than three categories. Show it on the entry as a tag with a `series-*` tone from the [palette](palette.md), one tone per category. |
| `data-search-ignore` | On child elements: text left out of matching, such as warnings or “not to be confused with” notes. |

See [catalog.en-US.json](../examples/catalog.en-US.json) for a full page.

Results rank name matches above definition matches above other text. Terms of up to three characters match whole words only, so put the abbreviations readers type in `data-name`.

Done when a short abbreviation, an accented word typed without its accent, and each category all return the expected entries. `scripts/check.cjs` covers a real term, an absent term, and Escape.
