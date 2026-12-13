"use client";

/**
 * Injects morph theme tokens as a scoped stylesheet with !important so they
 * beat next/font variable classes and any leftover recipe token CSS.
 */
export function PreviewThemeStyle({
  scopeId,
  vars,
}: {
  scopeId: string;
  vars: Record<string, string>;
}) {
  const entries = Object.entries(vars).filter(
    ([k, v]) => k.startsWith("--") && Boolean(v),
  );
  if (!entries.length) return null;

  // Fingerprint values (not just count) so React replaces the tag when colors change
  const fingerprint = entries.map(([k, v]) => `${k}:${v}`).join("|");
  const body = entries.map(([k, v]) => `  ${k}: ${v} !important;`).join("\n");
  const css = `
[data-dkit-preview-scope="${scopeId}"],
[data-dkit-preview-scope="${scopeId}"] [data-dkit-recipe-root],
[data-dkit-preview-scope="${scopeId}"] [data-dkit-recipe-body] {
${body}
}
`.trim();

  return (
    <style
      key={scopeId + ":" + fingerprint}
      data-dkit-preview-theme={scopeId}
      dangerouslySetInnerHTML={{ __html: css }}
    />
  );
}
