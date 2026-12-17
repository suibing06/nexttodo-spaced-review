import { PRESETS, type Preset } from "./review";

const zh = {
  preset: "预设",
  presets: {
    ebbinghaus: "艾宾浩斯 · 标准",
    intense: "艾宾浩斯 · 高频",
    easy: "轻松",
    custom: "自定义间隔",
  },
  presetLabel: (name: string, cumulative: number[]) => `${name}（约 ${cumulative.join("/")} 天）`,
  customLabel: "自定义间隔",
  customPlaceholder: "如：1, 3, 7, 14",
  customHint: "单位天：每完成一轮后隔多少天进行下一轮，1–365 的整数，最多 10 个",
  customInvalid: "请输入 1–365 的整数，用逗号分开，最多 10 个",
  topicLabel: "知识点",
  topicPlaceholder: "每行一个知识点，如：\n英语：虚拟语气\n数学：洛必达法则",
  generate: "生成复习计划",
  generating: "生成中…",
  needTopic: "先输入至少一个知识点",
  tooMany: "一次最多 20 行",
  generated: (n: number) => `已生成 ${n} 条复习计划`,
  failed: (message: string) => `操作失败：${message}`,
  tooFast: "操作太频繁，请稍等片刻再试",
  empty: "还没有复习计划",
  emptySub: "在上面输入知识点，生成按遗忘曲线安排的复习链",
  status: { not_started: "未开始", in_progress: "进行中", done: "已完成", broken: "链条不完整" },
  missing: (rounds: number[]) => `（缺少第 ${rounds.join("、")} 轮）`,
  rounds: (done: number, total: number) => `${done}/${total} 轮`,
  next: (date: string) => `下次：${date}`,
  after: (days: number) => `完成后 ${days} 天`,
  deletePlan: "删除计划",
  deleteAsk: (name: string, unfinished: number) =>
    `删除“${name}”的复习计划？${unfinished > 0 ? `未完成的 ${unfinished} 轮会被删除，` : ""}已完成的轮次会保留。`,
  deleted: "已删除复习计划",
  notInPlan: "这个事项不属于任何复习计划",
  planLine: (round: number, total: number, wait: number | null) =>
    `复习计划 · 第 ${round}/${total} 轮 · ${wait === null ? "最后一轮" : `完成后 ${wait} 天进行下一轮`}`,
  settingsPreset: "默认预设",
  settingsRemind: "提醒",
  remindOnDue: "到期日提醒",
  remindOnDueSub: "在每轮复习的到期日提醒",
  remindTime: "提醒时间",
  save: "保存",
  saved: "设置已保存",
};

const en: typeof zh = {
  preset: "Preset",
  presets: {
    ebbinghaus: "Ebbinghaus · Standard",
    intense: "Ebbinghaus · Intensive",
    easy: "Relaxed",
    custom: "Custom intervals",
  },
  presetLabel: (name: string, cumulative: number[]) => `${name} (~${cumulative.join("/")} days)`,
  customLabel: "Custom intervals",
  customPlaceholder: "e.g. 1, 3, 7, 14",
  customHint: "Days after each round for the next; whole numbers 1–365, up to 10",
  customInvalid: "Enter whole numbers 1–365 separated by commas, up to 10",
  topicLabel: "Topics",
  topicPlaceholder: "One topic per line, e.g.\nEnglish: Subjunctive mood\nMath: L'Hôpital's rule",
  generate: "Generate review plan",
  generating: "Generating…",
  needTopic: "Enter at least one topic first",
  tooMany: "Up to 20 lines at a time",
  generated: (n: number) => `Generated ${n} review plan${n === 1 ? "" : "s"}`,
  failed: (message: string) => `Could not finish: ${message}`,
  tooFast: "Too many writes just now; please wait a moment and try again",
  empty: "No review plans yet",
  emptySub: "Add topics above to build a review chain along the forgetting curve",
  status: { not_started: "Not started", in_progress: "In progress", done: "Done", broken: "Chain broken" },
  missing: (rounds: number[]) => ` (${rounds.length === 1 ? `round ${rounds[0]}` : `rounds ${rounds.join(", ")}`} missing)`,
  rounds: (done: number, total: number) => `${done}/${total} ${total === 1 ? "round" : "rounds"}`,
  next: (date: string) => `Next: ${date}`,
  after: (days: number) => `After previous: ${days} ${days === 1 ? "day" : "days"}`,
  deletePlan: "Delete plan",
  deleteAsk: (name: string, unfinished: number) =>
    `Delete the review plan “${name}”? ${unfinished > 0 ? `${unfinished} unfinished round${unfinished === 1 ? "" : "s"} will be deleted; ` : ""}finished rounds stay.`,
  deleted: "Review plan deleted",
  notInPlan: "This task is not part of a review plan",
  planLine: (round: number, total: number, wait: number | null) =>
    `Review plan · Round ${round}/${total} · ${wait === null ? "Last round" : `Next round ${wait} ${wait === 1 ? "day" : "days"} after finishing`}`,
  settingsPreset: "Default preset",
  settingsRemind: "Reminders",
  remindOnDue: "Remind on the due day",
  remindOnDueSub: "Remind on each round's due date",
  remindTime: "Reminder time",
  save: "Save",
  saved: "Settings saved",
};

export type Text = typeof zh;

/** The interface text in the language NextTodo is in. */
export const say = (): Text => (nt.context.language === "en" ? en : zh);

/** A preset's name in the interface, with the spaced days after each round for the fixed ones. */
export function presetName(preset: Preset, t: Text): string {
  if (preset === "custom") return t.presets.custom;
  let sum = 0;
  const cumulative = PRESETS[preset].map((days) => (sum += days));
  return t.presetLabel(t.presets[preset], cumulative);
}
