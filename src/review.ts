// The review plan's data and its rules: presets, what is kept in nt.storage, the tasks and links a plan is made of,
// and how a plan's progress reads from the tasks. Shared by the page, the detail panel and the settings page.
import type { Data, Json, PluginOp } from "@nexttodo/plugin";

export type Preset = "ebbinghaus" | "intense" | "easy" | "custom";

export type ReviewConfig = {
  preset: Preset;
  steps: number[];
  remindOnDue: boolean;
  remindTime: string;
};

export type ReviewItem = {
  id: string;
  title: string;
  subject?: string;
  createdOn: string;
  steps: number[];
  folderId: string;
  taskIds: string[];
};

/** The keys of the plugin's own data in nt.storage. */
export const KEYS = { config: "reviewConfig", items: "reviewItems", folder: "reviewFolderId" } as const;

/** Days after creation (the first) and after each round finished (the rest) for the fixed presets. */
export const PRESETS: Record<Exclude<Preset, "custom">, number[]> = {
  ebbinghaus: [1, 1, 2, 3, 8],
  intense: [1, 1, 2, 3, 8, 15],
  easy: [1, 3, 7, 14],
};

export const PRESET_ORDER: Preset[] = ["ebbinghaus", "intense", "easy", "custom"];

/** How many topics one press makes, and how many intervals a custom preset may have. */
export const MAX_LINES = 20;
export const MAX_STEPS = 10;

const DEFAULT_CONFIG: ReviewConfig = {
  preset: "ebbinghaus",
  steps: [...PRESETS.ebbinghaus],
  remindOnDue: true,
  remindTime: "20:00",
};

export const defaultConfig = (): ReviewConfig => ({ ...DEFAULT_CONFIG, steps: [...DEFAULT_CONFIG.steps] });

export const presetSteps = (preset: Exclude<Preset, "custom">): number[] => [...PRESETS[preset]];

export function isPreset(value: unknown): value is Preset {
  return typeof value === "string" && (PRESET_ORDER as string[]).includes(value);
}

export function isValidSteps(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= MAX_STEPS &&
    value.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 365)
  );
}

/** The intervals a user typed, comma separated, or null when they aren't 1–365 whole numbers, 1 to 10 of them. */
export function parseSteps(input: string): number[] | null {
  const parts = input.split(/[\s,，、]+/).filter(Boolean);
  if (parts.length < 1 || parts.length > MAX_STEPS) return null;
  if (parts.some((part) => !/^\d+$/.test(part))) return null;
  const steps = parts.map(Number);
  return isValidSteps(steps) ? steps : null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isTime = (value: unknown): value is string => typeof value === "string" && TIME.test(value);

/** Kept config, with anything missing or from an older format back to its default. */
export function normalizeConfig(raw: unknown): ReviewConfig {
  const fallback = defaultConfig();
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const source = raw as Record<string, unknown>;
  const preset = isPreset(source.preset) ? source.preset : fallback.preset;
  const steps = preset === "custom" ? (isValidSteps(source.steps) ? [...source.steps] : fallback.steps) : presetSteps(preset);
  return {
    preset,
    steps,
    remindOnDue: typeof source.remindOnDue === "boolean" ? source.remindOnDue : fallback.remindOnDue,
    remindTime: isTime(source.remindTime) ? source.remindTime : fallback.remindTime,
  };
}

/** Kept plans, dropping entries that can't be read as one, without throwing. */
export function normalizeItems(raw: unknown): ReviewItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ReviewItem[] = [];
  for (const entry of raw) {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
    const source = entry as Record<string, unknown>;
    if (typeof source.id !== "string" || !source.id) continue;
    if (typeof source.title !== "string" || !source.title.trim()) continue;
    if (!Array.isArray(source.taskIds) || source.taskIds.length === 0) continue;
    if (source.taskIds.some((id) => typeof id !== "string" || !id)) continue;
    const taskIds = source.taskIds as string[];
    let steps: number[];
    if (isValidSteps(source.steps) && source.steps.length === taskIds.length) {
      steps = [...source.steps];
    } else {
      const kept = Array.isArray(source.steps) ? (source.steps as unknown[]) : [];
      steps = taskIds.map((_, index) => {
        const value = kept[index];
        return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 365 ? value : 1;
      });
    }
    const subject = typeof source.subject === "string" && source.subject.trim() ? source.subject.trim() : undefined;
    items.push({
      id: source.id,
      title: source.title.trim(),
      ...(subject ? { subject } : {}),
      createdOn: typeof source.createdOn === "string" && DATE.test(source.createdOn) ? source.createdOn : localToday(),
      steps,
      folderId: typeof source.folderId === "string" ? source.folderId : "",
      taskIds,
    });
  }
  return items;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** A local date as `YYYY-MM-DD`. Never through toISOString, which is UTC. */
export const ymd = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

export const localToday = () => ymd(new Date());

/** `date` plus `days`, at noon so that a change of clocks doesn't move it to another day. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return ymd(new Date(year, month - 1, day + days, 12));
}

export type ParsedLine = { title: string; subject?: string };

/** One line: `subject：topic`, or just a topic. A colon with nothing on either side is kept as part of the topic. */
export function parseLine(line: string): ParsedLine | null {
  const text = line.trim();
  if (!text) return null;
  const match = text.match(/^([^：:]*)[：:]\s*(.*)$/);
  if (match) {
    const subject = match[1].trim();
    const title = match[2].trim();
    if (subject && title) return { subject, title };
    if (title) return { title };
  }
  return { title: text };
}

/** Every topic in the textarea, one per line, blank lines skipped. */
export function parseLines(text: string): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map(parseLine)
    .filter((line): line is ParsedLine => line !== null);
}

/** A round's task title: the topic with its round out of the whole chain. */
export const roundTitle = (title: string, round: number, total: number) => `复习 ${title}（${round}/${total}）`;

/** The folder for every plan, made once if it isn't there. On API 1.0 it is an ordinary folder at the root; the plugin
 * finds it again by the id it kept, or by its name, and makes a new one when it is gone. */
export async function ensureFolder(): Promise<string> {
  const { folders } = await nt.data();
  const all = folders ?? [];
  let kept: unknown;
  try {
    kept = await nt.storage.get(KEYS.folder);
  } catch {
    kept = undefined;
  }
  if (typeof kept === "string" && all.some((folder) => folder.id === kept)) return kept;
  const named = all.find((folder) => folder.parent_id === null && folder.name === "复习计划");
  if (named) {
    await nt.storage.set(KEYS.folder, named.id);
    return named.id;
  }
  const id = nt.id();
  try {
    await nt.apply([{ op: "folder.create", id, name: "复习计划" }]);
  } catch (error) {
    // Another device may have made the folder just now: the same name at the root is a conflict.
    if ((error as { code?: unknown }).code !== "conflict") throw error;
    const again = (await nt.data()).folders.find((folder) => folder.parent_id === null && folder.name === "复习计划");
    if (!again) throw error;
    await nt.storage.set(KEYS.folder, again.id);
    return again.id;
  }
  await nt.storage.set(KEYS.folder, id);
  return id;
}

/** The one batch that makes a plan: all its rounds, the first with a due date, the rest after the round before, chained by dependencies. */
export function buildOps(item: ReviewItem, config: ReviewConfig): PluginOp[] {
  const total = item.steps.length;
  const reminders = config.remindOnDue ? [{ days: 0, time: config.remindTime }] : undefined;
  const ops: PluginOp[] = [];
  for (let index = 0; index < total; index++) {
    const id = item.taskIds[index];
    const title = roundTitle(item.title, index + 1, total);
    if (index === 0) {
      ops.push({
        op: "task.create",
        id,
        folder_id: item.folderId,
        title,
        due: { date: addDays(item.createdOn, item.steps[0]), ...(reminders ? { reminders } : {}) },
      });
    } else {
      ops.push({
        op: "task.create",
        id,
        folder_id: item.folderId,
        title,
        due_after: { days: item.steps[index], ...(reminders ? { reminders } : {}) },
      });
    }
  }
  for (let index = 1; index < total; index++) {
    ops.push({ op: "dep.add", before: item.taskIds[index - 1], after: item.taskIds[index] });
  }
  return ops;
}

/** Makes a plan's tasks in one batch, with a due date on the first round and due-after links on the rest, then reports the plan. */
export async function createPlan(line: ParsedLine, steps: number[], config: ReviewConfig, folderId: string): Promise<ReviewItem> {
  const total = steps.length;
  const taskIds = Array.from({ length: total }, () => nt.id());
  const item: ReviewItem = {
    id: nt.id(),
    title: line.title,
    ...(line.subject ? { subject: line.subject } : {}),
    createdOn: localToday(),
    steps: [...steps],
    folderId,
    taskIds,
  };
  await nt.apply(buildOps(item, config));
  return item;
}

export async function readConfig(): Promise<ReviewConfig> {
  try {
    return normalizeConfig(await nt.storage.get(KEYS.config));
  } catch {
    return defaultConfig();
  }
}

export async function writeConfig(config: ReviewConfig): Promise<void> {
  await nt.storage.set(KEYS.config, config as unknown as NonNullable<Json>);
}

export async function readItems(): Promise<ReviewItem[]> {
  try {
    return normalizeItems(await nt.storage.get(KEYS.items));
  } catch {
    return [];
  }
}

export async function writeItems(items: ReviewItem[]): Promise<void> {
  await nt.storage.set(KEYS.items, items as unknown as NonNullable<Json>);
}

/** Adds a plan to the list kept, reading the latest first so another device's plans aren't lost. */
export async function addItem(item: ReviewItem): Promise<void> {
  const latest = await readItems();
  if (!latest.some((other) => other.id === item.id)) latest.push(item);
  await writeItems(latest);
}

export type PlanStatus = "not_started" | "in_progress" | "done" | "broken";
export type NextInfo = { kind: "date"; date: string } | { kind: "after"; days: number };

export type PlanState = {
  total: number;
  done: number;
  /** Rounds whose task is gone, 0-based. */
  missing: number[];
  status: PlanStatus;
  /** The round to review now: the first one not done that is still there; the last one there once all are done. */
  current: { index: number; taskId: string } | null;
  next: NextInfo | null;
};

/** Reads a plan's progress off the tasks it names: their done_at, and the due date or due-after of the round due now. */
export function analyzePlan(item: ReviewItem, data: Data): PlanState {
  const byId = new Map(data.tasks.map((task) => [task.id, task]));
  const total = item.taskIds.length;
  const missing: number[] = [];
  let done = 0;
  let firstOpen = -1;
  let lastThere = -1;
  for (let index = 0; index < total; index++) {
    const task = byId.get(item.taskIds[index]);
    if (!task) {
      missing.push(index);
      continue;
    }
    lastThere = index;
    if (task.done_at !== null) done++;
    else if (firstOpen === -1) firstOpen = index;
  }
  const status: PlanStatus = missing.length ? "broken" : done === total ? "done" : done === 0 ? "not_started" : "in_progress";
  let next: NextInfo | null = null;
  let current: PlanState["current"] = null;
  if (firstOpen !== -1) {
    const task = byId.get(item.taskIds[firstOpen])!;
    current = { index: firstOpen, taskId: task.id };
    if (task.due?.date) next = { kind: "date", date: task.due.date };
    else if (task.due_after) next = { kind: "after", days: task.due_after.days };
    else if (firstOpen > 0) next = { kind: "after", days: item.steps[firstOpen] ?? 1 };
  } else if (lastThere !== -1) {
    current = { index: lastThere, taskId: item.taskIds[lastThere] };
  }
  return { total, done, missing, status, current, next };
}

/** Where a task sits in a plan, or null for a task no plan names. */
export function findRound(items: ReviewItem[], taskId: string): { item: ReviewItem; index: number } | null {
  for (const item of items) {
    const index = item.taskIds.indexOf(taskId);
    if (index !== -1) return { item, index };
  }
  return null;
}

/** Days after round `index` (0-based) before the next one, or null for the last round. */
export function nextWait(item: ReviewItem, index: number): number | null {
  return index + 1 < item.taskIds.length ? (item.steps[index + 1] ?? null) : null;
}

/** Deletes the rounds not done yet, all in one batch, then drops the plan from the list; finished rounds are kept. */
export async function deletePlan(item: ReviewItem): Promise<number> {
  const { tasks } = await nt.data();
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const unfinished = item.taskIds.filter((id) => {
    const task = byId.get(id);
    return task !== undefined && task.done_at === null;
  });
  if (unfinished.length) {
    await nt.apply(unfinished.map((id) => ({ op: "task.delete" as const, id })));
  }
  const latest = await readItems();
  await writeItems(latest.filter((other) => other.id !== item.id));
  return unfinished.length;
}

/** A readable reason for a failed call: too many writes has its own wording, the rest carry the error's message. */
export function errorText(error: unknown, t: { failed: (message: string) => string; tooFast: string }): string {
  const code = error !== null && typeof error === "object" ? (error as { code?: unknown }).code : undefined;
  if (code === "too_fast") return t.tooFast;
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return t.failed(message || (typeof code === "string" ? code : "unknown"));
}
