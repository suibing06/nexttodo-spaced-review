// The review plan page: pick a preset, type topics, and make one review chain per topic.
import "./style.css";
import {
  MAX_LINES,
  PRESET_ORDER,
  type PlanState,
  type Preset,
  type ReviewConfig,
  type ReviewItem,
  addItem,
  analyzePlan,
  createPlan,
  defaultConfig,
  deletePlan,
  ensureFolder,
  errorText,
  parseLines,
  parseSteps,
  presetSteps,
  readConfig,
  readItems,
  writeConfig,
} from "./review";
import { type Text, presetName, say } from "./text";

type NtSelect = HTMLElement & { value: string };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const main = $<HTMLElement>("main");
const presetLabel = $("#preset-label");
const select = $<NtSelect>("#preset");
const customRow = $("#custom-row");
const customInput = $<HTMLInputElement>("#custom");
const customHint = $("#custom-hint");
const topicInput = $<HTMLTextAreaElement>("#input");
const msg = $("#msg");
const generate = $("#generate");
const list = $("#list");

/** The preset and intervals chosen here, with the reminders from the last settings read. */
let config: ReviewConfig = defaultConfig();
/** What is typed in the custom intervals box; kept apart so it isn't reset while typing. */
let customText = "";
let busy = false;
/** Whether the preset or intervals were changed on this page since it last took the saved settings. */
let presetDirty = false;
let optionsLang = "";
let renderSeq = 0;

function showMsg(text: string, error = false) {
  msg.textContent = text;
  msg.classList.toggle("error", error);
}

/** The generate button's wording and enabled state, and the custom intervals hint. */
function updateControls() {
  const t = say();
  const customOk = config.preset !== "custom" || parseSteps(customText) !== null;
  generate.textContent = busy ? t.generating : t.generate;
  generate.toggleAttribute("disabled", busy || !customOk);
  const custom = config.preset === "custom";
  customHint.hidden = !custom;
  customHint.textContent = custom ? (customOk ? t.customHint : t.customInvalid) : "";
  customHint.classList.toggle("error", custom && !customOk);
}

/** The preset options in the interface language; rebuilt only when the language changes, so an open menu isn't closed. */
function drawOptions(t: Text) {
  if (optionsLang === nt.context.language) return;
  optionsLang = nt.context.language;
  select.replaceChildren(...PRESET_ORDER.map((preset) => new Option(presetName(preset, t), preset)));
}

function emptyState(t: Text) {
  const empty = document.createElement("nt-empty");
  empty.setAttribute("icon", "book-open");
  const sub = document.createElement("span");
  sub.slot = "sub";
  sub.textContent = t.emptySub;
  empty.append(t.empty, sub);
  return empty;
}

function buildRow(item: ReviewItem, state: PlanState, nextText: string, t: Text): HTMLElement {
  const row = document.createElement("nt-row");
  row.setAttribute("clickable", "");
  row.setAttribute("chevron", "");

  const title = document.createElement("div");
  title.className = "row-title";
  if (item.subject) {
    const subject = document.createElement("span");
    subject.className = "subject";
    subject.textContent = item.subject;
    title.append(subject, " · ");
  }
  title.append(item.title);
  row.append(title);

  const sub = document.createElement("div");
  sub.slot = "sub";
  sub.className = "row-sub";
  const badge = document.createElement("nt-badge");
  badge.setAttribute("color", state.status === "broken" ? "error" : state.status === "not_started" ? "neutral" : "primary");
  badge.textContent =
    state.status === "broken" ? `${t.status.broken}${t.missing(state.missing.map((index) => index + 1))}` : t.status[state.status];
  sub.append(badge);
  const progress = document.createElement("span");
  progress.className = "seg";
  progress.textContent = t.rounds(state.done, state.total);
  sub.append(progress);
  if (nextText) {
    const next = document.createElement("span");
    next.className = "seg";
    next.textContent = nextText;
    sub.append(next);
  }
  row.append(sub);

  const remove = document.createElement("nt-button");
  remove.slot = "end";
  remove.setAttribute("variant", "text");
  remove.textContent = t.deletePlan;
  remove.addEventListener("click", (event) => {
    event.stopPropagation();
    void removePlan(item);
  });
  row.append(remove);

  if (state.current) {
    const taskId = state.current.taskId;
    row.addEventListener("click", () => void nt.ui.open(taskId));
  }
  return row;
}

/** Draws the whole page from the interface language, the kept plans and the tasks' done_at; it never writes. */
async function render() {
  const seq = ++renderSeq;
  const t = say();
  document.documentElement.lang = nt.context.language;
  main.dataset.layout = nt.context.layout;
  presetLabel.textContent = t.preset;
  select.setAttribute("aria-label", t.preset);
  drawOptions(t);
  if (select.value !== config.preset) select.value = config.preset;
  customInput.placeholder = t.customPlaceholder;
  customInput.setAttribute("aria-label", t.customLabel);
  customRow.hidden = config.preset !== "custom";
  if (config.preset === "custom" && document.activeElement !== customInput) customInput.value = customText;
  topicInput.placeholder = t.topicPlaceholder;
  topicInput.setAttribute("aria-label", t.topicLabel);
  updateControls();

  const data = await nt.data();
  const items = (await readItems()).slice().reverse();
  const rows = await Promise.all(
    items.map(async (item) => {
      const state = analyzePlan(item, data);
      let nextText = "";
      if (state.next) {
        nextText = state.next.kind === "date" ? t.next(await nt.format.date(state.next.date)) : t.after(state.next.days);
      }
      return { item, state, nextText };
    }),
  );
  if (seq !== renderSeq) return;
  if (!rows.length) {
    list.replaceChildren(emptyState(t));
    return;
  }
  list.replaceChildren(...rows.map(({ item, state, nextText }) => buildRow(item, state, nextText, t)));
}

async function persistConfig() {
  try {
    await writeConfig(config);
    // Saved: from here on the saved settings and this page agree, and a settings dialog saving something else wins.
    presetDirty = false;
  } catch {
    // The choice is saved again when a plan is made; a failed save here shouldn't interrupt what is being typed.
  }
}

async function removePlan(item: ReviewItem) {
  const t = say();
  const { tasks } = await nt.data();
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const unfinished = item.taskIds.filter((id) => {
    const task = byId.get(id);
    return task !== undefined && task.done_at === null;
  });
  const name = item.subject ? `${item.subject} · ${item.title}` : item.title;
  if (!(await nt.ui.confirm(t.deleteAsk(name, unfinished.length)))) return;
  try {
    await deletePlan(item);
    showMsg("");
    void nt.ui.toast(t.deleted);
  } catch (error) {
    showMsg(errorText(error, t), true);
  }
  void render();
}

/** Makes one plan per line, one nt.apply each; after each, the plan goes into the list kept. */
async function generatePlans() {
  if (busy) return;
  const t = say();
  const lines = parseLines(topicInput.value);
  if (!lines.length) {
    showMsg(t.needTopic, true);
    topicInput.focus();
    return;
  }
  if (lines.length > MAX_LINES) {
    showMsg(t.tooMany, true);
    return;
  }
  const steps = config.preset === "custom" ? parseSteps(customText) : presetSteps(config.preset);
  if (!steps) {
    showMsg(t.customInvalid, true);
    customInput.focus();
    return;
  }
  busy = true;
  showMsg("");
  updateControls();
  let created = 0;
  try {
    // Reminders come from the settings as last saved. The preset and intervals are the ones chosen here; where this
    // page's selection hasn't been touched, the settings page's default is used.
    const stored = await readConfig();
    const wanted: ReviewConfig = presetDirty ? { ...stored, preset: config.preset, steps } : { ...stored };
    if (JSON.stringify(wanted) !== JSON.stringify(stored)) await writeConfig(wanted);
    presetDirty = false;
    config = wanted;
    if (wanted.preset === "custom") customText = wanted.steps.join(", ");
    const folderId = await ensureFolder();
    for (const line of lines) {
      await addItem(await createPlan(line, wanted.steps, wanted, folderId));
      created++;
    }
    topicInput.value = "";
    const okay = t.generated(created);
    showMsg(okay);
    void nt.ui.toast(okay);
  } catch (error) {
    const why = errorText(error, t);
    showMsg(created ? `${t.generated(created)} · ${why}` : why, true);
  } finally {
    busy = false;
    updateControls();
    void render();
  }
}

select.addEventListener("change", () => {
  const preset = select.value as Preset;
  if (preset === "custom") {
    if (config.preset !== "custom") {
      customText = config.steps.join(", ");
      customInput.value = customText;
    }
    config = { ...config, preset: "custom", steps: parseSteps(customText) ?? config.steps };
  } else {
    config = { ...config, preset, steps: presetSteps(preset) };
  }
  presetDirty = true;
  void persistConfig();
  void render();
});

customInput.addEventListener("input", () => {
  customText = customInput.value;
  if (config.preset === "custom") presetDirty = true;
  updateControls();
});

customInput.addEventListener("change", () => {
  const steps = parseSteps(customText);
  if (!steps) return;
  config = { ...config, preset: "custom", steps };
  presetDirty = true;
  void persistConfig();
});

topicInput.addEventListener("input", () => {
  if (msg.textContent) showMsg("");
});

topicInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
    event.preventDefault();
    void generatePlans();
  }
});

generate.addEventListener("click", () => void generatePlans());

/** While this page's preset hasn't been touched, catches up with a default or reminder setting saved in the settings. */
async function syncConfig() {
  if (presetDirty || busy) return;
  const stored = await readConfig();
  if (JSON.stringify(stored) === JSON.stringify(config)) return;
  config = stored;
  customText = stored.steps.join(", ");
  void render();
}

window.addEventListener("focus", () => void syncConfig());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void syncConfig();
});

nt.on("data", () => {
  // Storage is part of the plugin's own data, so the settings dialog saving brings a `data` event here too.
  void syncConfig();
  void render();
});
nt.on("context", () => void render());

void (async () => {
  config = await readConfig();
  customText = config.steps.join(", ");
  await render();
})();
