# Code blocks

In HTML and SVG, start at the code margin, indent children by two spaces, align siblings, and align closing tags with their opening tags. Keep short related attributes such as `x` and `y` together.

```svg
<g text-anchor="middle">
  <text x="67" y="48">Body</text>
  <text x="333" y="48">Caption</text>
</g>
```

- Break long lines between complete attributes or arguments. Indent continuations one level. Keep short text beside its tag.
- Follow the project’s conventions for other languages. Preserve significant whitespace, tabs, and line breaks in quoted code and literals.
- Format the snippet before escaping it for HTML. Place the first character immediately after `<pre><code>` and the closing tags immediately after the last character. Page indentation then stays out of copied text. Use `code-block` for a custom wrapper.
- At 320 px with large text, check wrapping and copy the snippet. The copied spaces and line breaks should match the original.
