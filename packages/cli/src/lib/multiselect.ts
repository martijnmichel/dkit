import { MultiSelectPrompt } from "@clack/core";
import pc from "picocolors";

export type MultiselectOption<Value> = {
  value: Value;
  label?: string;
  hint?: string;
};

type MultiselectOpts<Value> = {
  message: string;
  options: MultiselectOption<Value>[];
  initialValues?: Value[];
  required?: boolean;
  maxItems?: number;
};

const BAR = "│";
const BAR_END = "└";
const STEP_ACTIVE = "◆";
const STEP_CANCEL = "■";
const STEP_ERROR = "▲";
const STEP_SUBMIT = "◇";
const CHECK_ACTIVE = "◻";
const CHECK_SELECTED = "◼";
const CHECK_INACTIVE = "◻";

function keyHint(label: string) {
  return pc.gray(pc.bgWhite(pc.inverse(` ${label} `)));
}

function controlsHint() {
  return pc.dim(
    `Press ${keyHint("space")} to select, ${keyHint("a")} to toggle all, ${keyHint("enter")} to submit`,
  );
}

function stepSymbol(
  state: "initial" | "active" | "cancel" | "error" | "submit",
) {
  switch (state) {
    case "cancel":
      return pc.red(STEP_CANCEL);
    case "error":
      return pc.yellow(STEP_ERROR);
    case "submit":
      return pc.green(STEP_SUBMIT);
    default:
      return pc.cyan(STEP_ACTIVE);
  }
}

function limitOptions<T>(params: {
  options: T[];
  maxItems: number | undefined;
  cursor: number;
  style: (option: T, active: boolean) => string;
}): string[] {
  const { cursor, options, style } = params;
  const paramMaxItems = params.maxItems ?? Number.POSITIVE_INFINITY;
  const outputMaxItems = Math.max(process.stdout.rows - 4, 0);
  const maxItems = Math.min(outputMaxItems, Math.max(paramMaxItems, 5));

  let slidingWindowLocation = 0;
  if (cursor >= slidingWindowLocation + maxItems - 3) {
    slidingWindowLocation = Math.max(
      Math.min(cursor - maxItems + 3, options.length - maxItems),
      0,
    );
  } else if (cursor < slidingWindowLocation + 2) {
    slidingWindowLocation = Math.max(cursor - 2, 0);
  }

  const shouldRenderTopEllipsis =
    maxItems < options.length && slidingWindowLocation > 0;
  const shouldRenderBottomEllipsis =
    maxItems < options.length &&
    slidingWindowLocation + maxItems < options.length;

  return options
    .slice(slidingWindowLocation, slidingWindowLocation + maxItems)
    .map((option, i, arr) => {
      const isTopLimit = i === 0 && shouldRenderTopEllipsis;
      const isBottomLimit = i === arr.length - 1 && shouldRenderBottomEllipsis;
      return isTopLimit || isBottomLimit
        ? pc.dim("…")
        : style(option, i + slidingWindowLocation === cursor);
    });
}

/**
 * Clack multiselect with an `a` = toggle-all hint (already handled by @clack/core).
 */
export function multiselect<Value>(
  opts: MultiselectOpts<Value>,
): Promise<Value[] | symbol> {
  const required = opts.required ?? true;

  const renderOption = (
    option: MultiselectOption<Value>,
    state:
      | "inactive"
      | "active"
      | "selected"
      | "active-selected"
      | "submitted"
      | "cancelled",
  ) => {
    const label = option.label ?? String(option.value);
    if (state === "active") {
      return `${pc.cyan(CHECK_ACTIVE)} ${label}${
        option.hint ? pc.dim(` (${option.hint})`) : ""
      }`;
    }
    if (state === "selected") {
      return `${pc.green(CHECK_SELECTED)} ${pc.dim(label)}`;
    }
    if (state === "cancelled") {
      return `${pc.strikethrough(pc.dim(label))}`;
    }
    if (state === "active-selected") {
      return `${pc.green(CHECK_SELECTED)} ${label}${
        option.hint ? pc.dim(` (${option.hint})`) : ""
      }`;
    }
    if (state === "submitted") {
      return `${pc.dim(label)}`;
    }
    return `${pc.dim(CHECK_INACTIVE)} ${pc.dim(label)}`;
  };

  return new MultiSelectPrompt({
    options: opts.options,
    initialValues: opts.initialValues,
    required,
    validate(selected: Value[]) {
      if (required && selected.length === 0) {
        return `Please select at least one option.\n${pc.reset(controlsHint())}`;
      }
    },
    render() {
      const title = `${pc.gray(BAR)}\n${stepSymbol(this.state)}  ${opts.message}\n`;

      const styleOption = (
        option: MultiselectOption<Value>,
        active: boolean,
      ) => {
        const selected = this.value.includes(option.value);
        if (active && selected) return renderOption(option, "active-selected");
        if (selected) return renderOption(option, "selected");
        return renderOption(option, active ? "active" : "inactive");
      };

      switch (this.state) {
        case "submit": {
          const labels = this.options
            .filter(({ value }) => this.value.includes(value))
            .map((option) => renderOption(option, "submitted"))
            .join(pc.dim(", "));
          return `${title}${pc.gray(BAR)}  ${labels || pc.dim("none")}`;
        }
        case "cancel": {
          const labels = this.options
            .filter(({ value }) => this.value.includes(value))
            .map((option) => renderOption(option, "cancelled"))
            .join(pc.dim(", "));
          return `${title}${pc.gray(BAR)}  ${
            labels.trim() ? `${labels}\n${pc.gray(BAR)}` : ""
          }`;
        }
        case "error": {
          const footer = this.error
            .split("\n")
            .map((ln, i) =>
              i === 0 ? `${pc.yellow(BAR)}  ${pc.yellow(ln)}` : `   ${ln}`,
            )
            .join("\n");
          return `${title}${pc.yellow(BAR)}  ${limitOptions({
            options: this.options,
            cursor: this.cursor,
            maxItems: opts.maxItems,
            style: styleOption,
          }).join(`\n${pc.yellow(BAR)}  `)}\n${footer}\n${pc.yellow(BAR_END)}\n`;
        }
        default: {
          return `${title}${pc.cyan(BAR)}  ${limitOptions({
            options: this.options,
            cursor: this.cursor,
            maxItems: opts.maxItems,
            style: styleOption,
          }).join(`\n${pc.cyan(BAR)}  `)}\n${pc.cyan(BAR_END)}\n${pc.reset(controlsHint())}\n`;
        }
      }
    },
  }).prompt() as Promise<Value[] | symbol>;
}
