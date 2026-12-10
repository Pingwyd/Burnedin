import { UI_CONFIG } from "../config/ui";
import { el } from "./dom";

export interface SliderSpec {
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  get(): number;
  set(value: number): void;
}

/** A column of labelled range sliders, in sections. Knows nothing about what the numbers mean. */
export class SliderList {
  readonly root = el("div", "panelbody");
  private readonly sliders: { spec: SliderSpec; range: HTMLInputElement; value: HTMLElement }[] = [];
  private section: HTMLElement | null = null;

  constructor(private readonly onChange: () => void) {}

  addSection(title: string): void {
    this.section = el("section");
    this.section.append(el("h3", "", title));
    this.root.append(this.section);
  }

  addSlider(spec: SliderSpec): void {
    const row = el("label", "row");
    const range = el("input");
    range.type = "range";
    range.min = String(spec.min);
    range.max = String(spec.max);
    range.step = String(spec.step);
    range.tabIndex = -1;
    range.value = String(spec.get());
    const value = el("span", "val");
    const entry = { spec, range, value };
    range.addEventListener("input", () => {
      spec.set(Number(range.value));
      this.paint(entry);
      this.onChange();
    });
    range.addEventListener("pointerup", () => range.blur());
    row.append(el("span", "name", spec.label + (spec.unit ? ` (${spec.unit})` : "")), value, range);
    this.section?.append(row);
    this.sliders.push(entry);
    this.paint(entry);
  }

  resetAll(): void {
    for (const s of this.sliders) {
      s.spec.set(s.spec.defaultValue);
      s.range.value = String(s.spec.defaultValue);
      this.paint(s);
    }
    this.onChange();
  }

  private paint(s: { spec: SliderSpec; value: HTMLElement }): void {
    const v = s.spec.get();
    const decimals = s.spec.step < UI_CONFIG.fineStepLimit ? UI_CONFIG.fineDecimals : UI_CONFIG.coarseDecimals;
    s.value.textContent = Number.isInteger(v) ? String(v) : v.toFixed(decimals);
    s.value.classList.toggle("changed", v !== s.spec.defaultValue);
  }
}
