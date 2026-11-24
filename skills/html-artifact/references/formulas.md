# Formulas

Write MathML directly in `sectionsHtml`, converting any supplied LaTeX. Keep operators, order, and limits as in the source, and define symbols and units in the surrounding text.

- Inline: `<math><mi>x</mi><mo>=</mo><mn>2</mn></math>`.
- Displayed: wrap it in `.formula`. The block grows to fit fractions and indices, and wide equations scroll sideways.

```html
<div class="formula">
  <math display="block">
    <mi>v</mi><mo>=</mo><mfrac><mi>d</mi><mi>t</mi></mfrac>
  </math>
</div>
```

Use `mfrac` for fractions, `msup` for powers, `msub` for subscripts, and `msqrt` for roots. Let the template size the block; give it no height of its own.

Done when, on a narrow screen with large text, every numerator, denominator, and index is fully visible.
