# Spaced Review

[简体中文](README.md)

Turn a topic you learned into a review chain that follows the forgetting curve: review about 1, 2, 4, 7 and 15 days after learning. Each round is a NextTodo task, the next round unlocks only after the one before is done, and a round due appears in Next. It is for light "due review" of knowledge points, not flashcards. Type topics on the plugin page (one per line, `Subject: topic` works), pick a preset, and press "Generate review plan".

![Review page in English: type topics, generate review chains](screenshots/page-light-en.png)
![The review panel in a task's details (dark mode)](screenshots/panel-dark-zh.png)
![Settings: presets, intervals and reminders](screenshots/settings-light-zh.png)
![Review page in Chinese](screenshots/page-light-zh.png)
![Phone layout](screenshots/page-phone-zh.jpg)

- Each line makes one chain: the plugin creates every round in the folder “复习计划” at the root and links them with dependencies. Round one is due today plus the first interval; every later round is due X days after the round before it is finished.
- The list shows progress, status (Not started / In progress / Done / Chain broken) and the next date (or "X days after previous"); tap a row to open the round to review now.
- A round's details show "Review plan · Round k/N · Next round X days after finishing"; the last round says "Last round".
- "Delete plan" removes the unfinished rounds and keeps the finished ones. If a round is deleted by hand, the list shows "Chain broken (round k missing)" and the plan can still be deleted.
- Presets: Ebbinghaus · Standard (1/2/4/7/15 days, 5 rounds), Ebbinghaus · Intensive (1/2/4/7/15/30 days, 6 rounds), Relaxed (1/4/11/25 days, 4 rounds), and Custom (whole numbers 1–365, up to 10).
- By default each round reminds on its due day at 20:00, using the task's own reminders; change whether and when in the plugin's settings.
- Up to 20 lines at a time; each chain is one submission and one step to undo. Duplicate titles are allowed.
- Needs the `read` and `write` permissions (read and change tasks and folders): the current NextTodo 1.0.822 has plugin API 1.0, which has no plugin-owned folders, so the plugin keeps its tasks in an ordinary folder “复习计划” at the root and follows them by id. You can still edit that folder and its tasks as usual.

## Data

The plugin's own data lives in `nt.storage`: `reviewConfig` (preset, intervals, reminder switch and time), `reviewItems` (title, subject, creation date, intervals, folder id and round task ids), and `reviewFolderId`. The tasks, folder and dependencies are NextTodo's data: complete, rename or move them in NextTodo as usual; the plugin follows them by id. Renaming or moving the folder doesn't matter; if the folder (and the rounds in it) is deleted, the page marks the chain as broken and the next plan makes a new folder.

## Known limits

- Written for **API 1.0**, because the newest NextTodo release (1.0.822, 2026-12-11) supports plugins up to 1.0; the API 1.2 features the specification asks for (plugin-owned folders, `<nt-card>`, `<nt-time>`, no permissions) are not in a release yet. Once NextTodo supports 1.2, the `api-1.2` branch of this repository has that version (no permissions, plugin-owned folder).
- If plans are generated on several devices at the same time, `reviewItems` is one storage key and the last write may replace items another device just added (NextTodo keeps the last write per key). The tasks themselves are not lost, only possibly no longer listed.
- The folder name “复习计划” and task titles “复习 …（k/N）” are Chinese as specified, also in the English interface.
- "X days after previous" comes from NextTodo's due-after calculation. If a round is deleted, later rounds keep their original links; the page marks the chain as broken.

## Development

```sh
npm install
npm run build        # type-check and pack dist/plugin.zip
npm run check -- --strict
npm run dev          # with NextTodo's developer mode, http://127.0.0.1:5174
```

Pages: `index.html` (plugin page), `detail.html` (task detail panel), `settings.html` (settings); logic in `src/review.ts`, wording in `src/text.ts`. See [Write a plugin](https://juniexd.github.io/NextTodo/en/guide/plugins) for the guide.

## Publishing

1. Raise `plugin.json`'s `version` and commit (with `package-lock.json`).
2. `git tag -a v1.0.0 -m "What changed"`, `git push origin v1.0.0`; GitHub Actions checks and publishes the Release with `plugin.zip`.
3. For the community list, open a PR to `plugins.json` in [nexttodo-plugins](https://github.com/JunieXD/nexttodo-plugins).
