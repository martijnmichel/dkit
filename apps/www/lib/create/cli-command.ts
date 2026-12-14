import {
  resolvePresetForCli,
  type CreateThemeState,
} from "@/lib/create/themes";

/**
 * Live DIY install command for /create — mirrors the preview recipe + theme.
 * Host (Docker / Railway / existing) is prompted by the CLI.
 * Preset is always a short opaque code (safe to copy without quoting).
 */
export function buildCreateCliCommand(opts: {
  recipeId: string;
  theme: CreateThemeState;
  licenseKey?: string;
  directory?: string;
}): string {
  const dir = (opts.directory?.trim() || "my-site").replace(/\s+/g, "-");
  const recipe = opts.recipeId.trim() || "blog";
  const preset = resolvePresetForCli(opts.theme);

  const lines: string[] = [];
  const key = opts.licenseKey?.trim();
  if (key) {
    lines.push(`npx @kurbo/dkit login --key ${key}`);
  }
  lines.push(
    `npx @kurbo/dkit create ${recipe} ${dir} --shadcn-preset ${preset}`,
  );
  return lines.join("\n");
}
