// In a task's details: which round of which review plan it is, and how long after finishing this round the next comes.
import "./panel.css";
import { findRound, nextWait, readItems } from "./review";
import { type Text, say } from "./text";

const box = document.querySelector<HTMLElement>("#panel")!;
let renderSeq = 0;

function drawEmpty(t: Text) {
  const empty = document.createElement("nt-empty");
  empty.setAttribute("icon", "book-open");
  empty.textContent = t.notInPlan;
  box.replaceChildren(empty);
}

function drawPlan(line: string, name: string) {
  const plan = document.createElement("div");
  plan.className = "plan";
  const main = document.createElement("div");
  main.className = "plan-line";
  main.textContent = line;
  const sub = document.createElement("div");
  sub.className = "plan-name";
  sub.textContent = name;
  plan.append(main, sub);
  box.replaceChildren(plan);
}

async function render() {
  const seq = ++renderSeq;
  const t = say();
  document.documentElement.lang = nt.context.language;
  const taskId = nt.context.task;
  if (!taskId) {
    drawEmpty(t);
    return;
  }
  const items = await readItems();
  const found = findRound(items, taskId);
  if (seq !== renderSeq) return;
  if (!found) {
    drawEmpty(t);
    return;
  }
  const { item, index } = found;
  const total = item.taskIds.length;
  const name = item.subject ? `${item.subject} · ${item.title}` : item.title;
  drawPlan(t.planLine(index + 1, total, nextWait(item, index)), name);
}

nt.on("data", () => void render());
nt.on("context", () => void render());
void render();
