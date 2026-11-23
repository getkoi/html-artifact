# Diagrams

- Place each figure directly inside its section. Use `<figure><div class="fig"><svg role="img" aria-label="..." viewBox="0 0 W H" style="width:100%">...</svg></div><figcaption>...</figcaption></figure>`. In both themes, the drawing can extend past the text column while the caption follows the reading width.
- Set a content-based `min-width` on the SVG if the labels need more room. On narrow screens, the figure scrolls inside `.fig`.
- Use `currentColor` for text and strokes. Use color to convey meaning. For example, pair `fill="var(--color-primary-fill)"` with `stroke="var(--color-primary-stroke)"`.
- For flows, use `svg.diagram-flow`. Apply the [palette](palette.md) to node rectangles and keep labels in `currentColor`. Explicit SVG fill and stroke values take precedence, including `none`.
- Inherit the figure’s font family. Use `var(--font-size-diagram-label)` for labels and `var(--font-size-diagram-note)` for notes. Keep labels brief (typically one to three words in English). Put explanations in the caption.
- Define arrowheads with `<defs><marker id="arrow" ...>` and `marker-end="url(#arrow)"`. Label arrows with the action or timing, such as “reads” or “every 30 s.”
- Align elements on a 10 px grid and leave 20% spare width in boxes for differences between fonts.
- Give each drawing one point. Place comparisons side by side. Arrange flows in the document’s reading direction and layers from top to bottom. Add a legend when symbols or colors recur.
