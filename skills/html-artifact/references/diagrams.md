# Diagrams

Give each drawing one point. Place comparisons side by side, flows in reading direction, and layers from top to bottom.

## Structure

```html
<figure>
  <div class="fig">
    <svg role="img" aria-label="What the drawing shows" viewBox="0 0 W H" style="width:100%">…</svg>
  </div>
  <figcaption>The point of the drawing.</figcaption>
</figure>
```

- Place each figure directly inside its section. The drawing may extend past the text column; the caption follows the reading width.
- Every SVG has `role="img"` and an `aria-label` in the page language. This applies to charts too.
- When labels need room, set a content-based `min-width` on the SVG. On narrow screens the figure then scrolls inside `.fig`.

## Labels and color

- Labels inherit the figure’s font. Size them with `var(--font-size-diagram-label)`, and notes with `var(--font-size-diagram-note)`. Keep labels to one to three words and put explanations in the caption.
- Use `currentColor` for text and strokes, and color only to carry meaning. A shape that holds a label takes a `-surface` fill; a colored label takes a `-text` fill (see the [palette](palette.md)). Add a legend when symbols or colors recur.
- In captions and running text, point to a part of a figure by its label or its position, such as “the top block, marked *from reserves*.” The page draws every tone in gray, so a color name matches nothing the reader sees.
- Draw connectors as horizontal and vertical segments, 1 px wide. Shapes take flat fills, text carries the meaning, and the drawing stays still.
- Align elements on a 10 px grid. Leave 20% spare width in boxes, because the reader may switch fonts.

## Flows

- Use `svg.diagram-flow`. Give node rectangles a `data-tone` from the [palette](palette.md), such as `<rect data-tone="primary" …/>`. Their fill is the tone’s `-surface`, so labels stay readable. Rectangles without one take the neutral tone. Explicit `fill` and `stroke` values, including `none`, take precedence.
- Define arrowheads once with `<defs><marker id="arrow" …>` and use `marker-end="url(#arrow)"`. Label each arrow with its action or timing, such as “reads” or “every 30 s.”
- See the flow in [guide.pt-BR.json](../examples/guide.pt-BR.json).
