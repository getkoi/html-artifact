# Color palette

In the [template](../templates/artifact.html), `visual-themes` defines the Paper palette and Box overrides the same properties. The `color-modes` block reads `input:checked`. Each `light-dark()` pair gives the light color first and the dark color second. Change a pair to update every component that uses it.

- Use `--color-page-background` for the page and `--color-surface-raised` for cards and popovers.
- Use `--color-text-primary` for body text, `--color-text-secondary` for captions, and `--color-border-subtle` for dividers.
- Use `--color-accent` for links, emphasis, and focus indicators.
- Pair `-stroke` outlines with `-fill` backgrounds. Semantic `data-tone` values are `primary`, `secondary`, `attention`, `neutral`, and `critical`. Use `series-1` through `series-5` for categories. Box gives each series a distinct gray fill and stroke in both modes.
- Use the same tone for a series across bars, legends, and table tags. For example, pair `<rect data-tone="series-2" width="40" height="8"/>` in `svg.diagram-bars` with `<span class="tag" data-tone="series-2">Group B</span>`. Label each series in text. Use patterns or line styles for additional series.
