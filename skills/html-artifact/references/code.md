# Code blocks

Format the snippet first, then escape it for HTML.

- In HTML and SVG, indent children by two spaces and align closing tags with their opening tags. Keep short related attributes, such as `x` and `y`, together. Break long lines between complete attributes, with continuations one level in.
- Keep significant whitespace, tabs, and line breaks exactly as in the source.
- Write the first character right after `<pre><code>` and the closing tags right after the last character. Copied text then carries no page indentation.

```svg
<g text-anchor="middle">
  <text x="67" y="48">Body</text>
  <text x="333" y="48">Caption</text>
</g>
```

Done when, at 320 px with large text, a copied snippet matches the original character for character.
