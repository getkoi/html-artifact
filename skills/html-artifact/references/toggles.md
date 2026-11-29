# Toggles

Toggles suit yes-or-no checklists the reader fills in, such as a scoring questionnaire, acceptance criteria, or a readiness list. The template styles them; the page supplies the script that reads or saves the answers.

## Markup

Wrap the list in `.toggles`. Each row is a `label.toggle` holding the text, a checkbox with `role="switch"`, an optional state label, and the track, in that order.

```html
<div class="toggles" id="criteria">
  <label class="toggle">
    <span class="toggle-text"><b>1. ROE</b>Was the five-year average ROE above 10%?</span>
    <input type="checkbox" role="switch" data-key="roe">
    <span class="toggle-state" data-on="Yes" data-off="No" aria-hidden="true"></span>
    <span class="toggle-track" aria-hidden="true"></span>
  </label>
</div>
```

- The whole row is the click target, so the reader can tap the text or the switch.
- `b` inside `.toggle-text` is an optional small-caps title above the question.
- `.toggle-state` shows `data-on` or `data-off` next to the switch. Write both in the page language. It is hidden from assistive technology, which already announces the switch state.
- Keep the checkbox in the DOM. Do not use `display:none` on it, or the row loses keyboard focus.
- Do not reuse template class names, such as `.sw` (legend swatch) or `.tile` (settings preview), for custom controls. Their borders and sizes leak into the control.

## Script

Read `input.checked` on `change`. To keep answers across visits, save them in `localStorage` inside `try`/`catch`, and render a usable empty state when storage is blocked. Say on the page that answers stay in that browser.

```js
const list = document.getElementById('criteria');
const KEY = 'page-criteria-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
list.querySelectorAll('input').forEach(input => {
  input.checked = !!saved[input.dataset.key];
  input.addEventListener('change', () => {
    saved[input.dataset.key] = input.checked;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
  });
});
```

Done when each row toggles by click, by tap on its text, and by Space on the keyboard; focus shows a ring around the track; and the track reads clearly in Paper and Box, light and dark, and at 375 px with long questions.
