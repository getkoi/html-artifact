# Text-only chats

Ask for the [template](../templates/artifact.html) and the dictionary for the page language ([pt-BR](../locales/pt-BR.json) or [en-US](../locales/en-US.json)).

1. Replace each uppercase placeholder with the matching field: `{{TITLE}}` takes `title`, `{{TYPE_AND_DATE}}` takes `typeAndDate`, `{{SECTIONS_HTML}}` takes `sectionsHtml`, and so on. `{{GLOSSARY_JSON}}` takes `glossary`, and `{{INTRO}}` takes `introHtml` when there is one. Join list fields with line breaks.
2. Replace each `{{ui.key}}` with its dictionary value.
3. Escape plain text and labels for HTML. In the glossary JSON, encode `<` as `<`.

The page is done when no `{{` remains. Tell the user the scripts neither generated nor checked it.
