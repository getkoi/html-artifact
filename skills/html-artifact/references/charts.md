# Data charts

- Use bars to compare categories. Use lines for ordered horizontal scales such as time or distance. Keep gaps where the source has missing values. Start bars at a common zero baseline.
- Use `figure > .fig > svg` and place a `figcaption` after `.fig`. Apply `--font-size-diagram-label` to labels and `--font-size-diagram-note` to notes. Label axes or values with units. Position marks according to the source data.
- In `svg.diagram-bars`, apply `data-tone="series-1"` to each first-series rectangle. In `svg.diagram-lines`, apply it to a path or polyline and its circle markers. Use the [palette](palette.md) and set line width with `stroke-width`. Distinguish series with labels, dash patterns, or marker shapes as well as color.
- Give each SVG `role="img"` and an accessible name. Explain the finding in the caption. Include exact values in text or a table when readers need them. Check both themes on a narrow screen.
