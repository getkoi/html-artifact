# Data charts

Build each chart as a figure, following [diagrams](diagrams.md) for structure, labels, and accessible names.

- Use bars to compare categories, starting from a common zero baseline. Use lines for ordered scales such as time or distance, with gaps where the source has missing values.
- Place every mark at its source value. Label axes or values with units.
- In `svg.diagram-bars`, give each rectangle of a series the same `data-tone`, such as `series-1`. In `svg.diagram-lines`, give it to the path or polyline and its circle markers, and set line width with `stroke-width`. Tones come from the [palette](palette.md).
- Tell series apart by label, dash pattern, or marker shape as well as color.
- State the finding in the caption. When readers need exact values, give them in text or a table.
