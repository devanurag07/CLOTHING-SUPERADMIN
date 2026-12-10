#!/usr/bin/env node
/**
 * Fails when user-visible text is hardcoded in JSX instead of going through next-intl.
 *
 *   node scripts/i18n-lint.mjs [dirs...]     (default: app components features)
 *
 * Flags: JSX text containing letters, and string literals in user-visible attributes
 * (placeholder, title, alt, aria-label, label, description, message, ...).
 * Ignores components/ui/** (shadcn primitives) and words in ALLOW below.
 * Suppress a line with a trailing comment: {/* i18n-ignore *\/} or // i18n-ignore
 * The same script lives in every TMS frontend: keep the copies in sync.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ATTRS = new Set([
  "placeholder", "title", "alt", "aria-label", "label", "description", "message",
  "emptyMessage", "subtitle", "tooltip", "helperText", "confirmText", "cancelText",
  "body", "hint", "heading", "caption", "emptyText", "totalLabel", "unitLabel",
]);
// Brand names and symbols that are the same in every language.
const ALLOW = [/^(INR|USD|EUR|KWD|AED|GBP)$/, /^TryMyStyle$/i, /^Try My Style$/i, /^Diona$/i, /^Maletti$/i, /^VTO$/, /^OK$/, /^AI$/];
const IGNORE_DIRS = [`components${path.sep}ui`, "node_modules", ".next"];
// Internal developer tools / previews: not shown to customers or salon staff.
const IGNORE_PATHS = /dev-tools|-preview|[\\/]dev[\\/]/;

const root = process.cwd();
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ["app", "components", "features", "design-system"];
const problems = [];

function walk(dir) {
  if (!fs.existsSync(dir) || IGNORE_DIRS.some((d) => dir.includes(d))) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (p.endsWith(".tsx") && !IGNORE_PATHS.test(p)) check(p);
  }
}

function visible(text) {
  const t = text.replace(/&[a-z]+;/gi, "").replace(/\s+/g, " ").trim();
  return /\p{L}{2,}/u.test(t) && !ALLOW.some((re) => re.test(t));
}

function check(file) {
  const src = fs.readFileSync(file, "utf8");
  const lines = src.split("\n");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const report = (node, text) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    if (/i18n-ignore/.test(lines[line] ?? "")) return;
    problems.push(`${path.relative(root, file)}:${line + 1}  ${JSON.stringify(text.replace(/\s+/g, " ").trim())}`);
  };
  // Look through conditionals/logic (not into calls) for literal text: {cond ? "Text" : `Other ${x}`}.
  const scan = (e) => {
    if (!e) return;
    if (ts.isParenthesizedExpression(e)) return scan(e.expression);
    if (ts.isConditionalExpression(e)) return (scan(e.whenTrue), scan(e.whenFalse));
    if (ts.isBinaryExpression(e) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind))
      return (scan(e.left), scan(e.right));
    if (ts.isStringLiteralLike(e) && visible(e.text)) return report(e, e.text);
    if (ts.isTemplateExpression(e)) {
      const text = [e.head.text, ...e.templateSpans.map((s) => s.literal.text)].join(" ");
      if (visible(text)) report(e, e.getText());
    }
  };
  const visit = (node) => {
    if (ts.isJsxText(node) && visible(node.text)) report(node, node.text);
    if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent)))
      scan(node.expression);
    if (ts.isJsxAttribute(node) && ATTRS.has(node.name.getText())) {
      const init = node.initializer;
      if (init && ts.isStringLiteral(init) && visible(init.text)) report(node, init.text);
      if (init && ts.isJsxExpression(init)) scan(init.expression);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

dirs.forEach((d) => walk(path.join(root, d)));
if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} hardcoded UI string(s). Move them to messages/en.json and use t().`);
  process.exitCode = 1; // not process.exit(): it can truncate piped stderr
} else {
  console.log("i18n-lint: no hardcoded UI strings");
}
