# Formulas

Put MathML directly in `SECTIONS_HTML`. Use inline math for short expressions, such as `<math><mi>x</mi><mo>=</mo><mn>2</mn></math>`. For a displayed equation, wrap it as follows.

```html
<div class="formula">
  <math display="block">
    <mi>v</mi><mo>=</mo><mfrac><mi>d</mi><mi>t</mi></mfrac>
  </math>
</div>
```

Define symbols and units in the surrounding text. Preserve operators, order, and limits. Convert supplied LaTeX to MathML during generation. Use `mfrac` for fractions, `msup` for powers, `msub` for subscripts, and `msqrt` for square roots. The browser renders the formula offline.

Let the block grow to fit fractions, roots, and indices. Keep the template’s `formula` spacing and avoid fixed heights, `max-height`, or vertical scrolling. Wide equations can scroll horizontally inside the column. On a narrow screen with large text, check that the numerator and denominator are fully visible.
