// The plugin's settings: the default preset, and whether and when each round's due day reminds.
import "./settings.css";
import {
  PRESET_ORDER,
  type Preset,
  type ReviewConfig,
  defaultConfig,
  errorText,
  isTime,
  parseSteps,
  presetSteps,
  readConfig,
  writeConfig,
} from "./review";
import { type Text, presetName, say } from "./text";

type NtSelect = HTMLElement & { value: string };
type NtSwitch = HTMLElement & { checked: boolean };
type NtTime = HTMLElement & { value: string };

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const presetCard = $("#preset-card");
const remindCard = $("#remind-card");
const presetSelect = $<NtSelect>("#preset");
const customRow = $("#custom-row");
const customInput = $<HTMLInputElement>("#custom");
const customHint = $("#custom-hint");
const remindSwitch = $<NtSwitch>("#remind");
const remindLabel = $("#remind-label");
const remindSub = $("#remind-sub");
const timeLabel = $("#time-label");
const time = $<NtTime>("#time");
const save = $("#save");

let config: ReviewConfig = defaultConfig();
let customText = "";
let optionsLang = "";
let loaded = false;

function drawOptions(t: Text) {
  if (optionsLang === nt.context.language) return;
  optionsLang = nt.context.language;
  presetSelect.replaceChildren(...PRESET_ORDER.map((preset) => new Option(presetName(preset, t), preset)));
}

function updateControls() {
  const t = say();
  const custom = config.preset === "custom";
  const customOk = !custom || parseSteps(customText) !== null;
  save.toggleAttribute("disabled", !customOk);
  customHint.hidden = !custom;
  customHint.textContent = custom ? (customOk ? t.customHint : t.customInvalid) : "";
  customHint.classList.toggle("error", custom && !customOk);
}

function render() {
  const t = say();
  document.documentElement.lang = nt.context.language;
  presetCard.setAttribute("label", t.settingsPreset);
  remindCard.setAttribute("label", t.settingsRemind);
  presetSelect.setAttribute("aria-label", t.settingsPreset);
  drawOptions(t);
  if (presetSelect.value !== config.preset) presetSelect.value = config.preset;
  customRow.hidden = config.preset !== "custom";
  customInput.placeholder = t.customPlaceholder;
  customInput.setAttribute("aria-label", t.customLabel);
  if (config.preset === "custom" && document.activeElement !== customInput) customInput.value = customText;
  remindLabel.textContent = t.remindOnDue;
  remindSub.textContent = t.remindOnDueSub;
  remindSwitch.setAttribute("aria-label", t.remindOnDue);
  remindSwitch.checked = config.remindOnDue;
  timeLabel.textContent = t.remindTime;
  time.setAttribute("aria-label", t.remindTime);
  time.value = config.remindTime;
  save.textContent = t.save;
  updateControls();
}

async function load() {
  config = await readConfig();
  customText = config.steps.join(", ");
  loaded = true;
  render();
}

presetSelect.addEventListener("change", () => {
  const preset = presetSelect.value as Preset;
  if (preset === "custom") {
    if (config.preset !== "custom") {
      customText = config.steps.join(", ");
      customInput.value = customText;
    }
    config = { ...config, preset: "custom", steps: parseSteps(customText) ?? config.steps };
  } else {
    config = { ...config, preset, steps: presetSteps(preset) };
  }
  render();
});

customInput.addEventListener("input", () => {
  customText = customInput.value;
  updateControls();
});

customInput.addEventListener("change", () => {
  const steps = parseSteps(customText);
  if (steps) config = { ...config, preset: "custom", steps };
});

remindSwitch.addEventListener("change", () => {
  config = { ...config, remindOnDue: remindSwitch.checked };
});

time.addEventListener("change", () => {
  config = { ...config, remindTime: isTime(time.value) ? time.value : "20:00" };
});

save.addEventListener("click", () => void saveSettings());

async function saveSettings() {
  const t = say();
  const steps = config.preset === "custom" ? parseSteps(customText) : presetSteps(config.preset);
  if (!steps) {
    updateControls();
    customInput.focus();
    return;
  }
  const next: ReviewConfig = {
    preset: config.preset,
    steps,
    remindOnDue: remindSwitch.checked,
    remindTime: isTime(time.value) ? time.value : "20:00",
  };
  try {
    await writeConfig(next);
    config = next;
    customText = steps.join(", ");
    void nt.ui.toast(t.saved);
  } catch (error) {
    void nt.ui.toast(errorText(error, t));
  }
}

render();
void load();
nt.on("context", () => {
  if (loaded) render();
});
