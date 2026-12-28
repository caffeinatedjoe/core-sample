// Sample vault for "Just looking". Shows Live Preview features without sync.

import { makeFile } from './notes.js';

export const SAMPLE_TOUR_PATH = 'Tour.md';
export const SAMPLE_TASKS_PATH = 'Projects/Sample tasks.md';
export const SAMPLE_EMBED_PATH = 'Reference/Embedded note.md';

export const SAMPLE_META_KEY = 'onboardingSample';

export function buildSampleVault(now = Date.now()) {
  const tour = makeFile(SAMPLE_TOUR_PATH, `# Tour

Welcome to a sample vault. Tap around. Nothing here syncs until you set up for real.

## Live Preview

Tap a line to edit its Markdown. Tap away to see it rendered again.

- Regular bullet
- [ ] Open task
- [x] Done task

## Callout

> [!tip] Try this
> Check a task below, or open the embedded note.

## Table

| Feature | In sample |
| --- | --- |
| Tasks | Yes |
| Embeds | Yes |
| Comments | Yes |

## Math

Inline $a^2 + b^2 = c^2$ and a block:

$$
\\sum_{n=1}^{3} n = 6
$$

## Embed

![[Embedded note]]

## Dataview tasks

\`\`\`dataview
TASK FROM "Projects"
WHERE !completed
\`\`\`

## Comment

The next sentence has a document comment marker you can open from the chip.

<!--c:sample1-->Sample highlighted text<!--/c:sample1-->
<!--co:sample1 {"v":1,"id":"sample1","resolved":false}-->
<!--co:sample1 e:1 a:guide t:hi here is a sample comment-->
`, now);

  const tasks = makeFile(SAMPLE_TASKS_PATH, `# Sample tasks

- [ ] Draft the field notes
- [ ] Pack the core boxes
- [x] Label the strata
- [ ] Review [[Tour]]
`, now + 1);

  const embed = makeFile(SAMPLE_EMBED_PATH, `# Embedded note

This note is pulled into the tour with \`![[Embedded note]]\`.

- Nested checklist item
- Another line with **bold** and *italic*
`, now + 2);

  return [tour, tasks, embed];
}

export function sampleFolderList() {
  return ['Projects', 'Reference'];
}
