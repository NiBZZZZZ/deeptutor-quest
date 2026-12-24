import { createRng } from "@/curriculum/generators/prng";

export const MAX_LEN = 200;
export const MAX_TOKENS = 80;
export const MAX_DEPTH = 16;

export const ALLOWED_FUNCTIONS = new Set([
  "sqrt",
  "abs",
  "sin",
  "cos",
  "tan",
  "log",
  "ln",
  "exp",
]);

export type MathAstNode =
  | { type: "num"; value: number }
  | { type: "var"; name: string }
  | { type: "const"; name: "pi" | "e"; value: number }
  | { type: "neg"; arg: MathAstNode }
  | { type: "bin"; op: "+" | "-" | "*" | "/" | "^"; left: MathAstNode; right: MathAstNode }
  | { type: "fn"; name: string; arg: MathAstNode };

type Token =
  | { kind: "num"; value: number }
  | { kind: "ident"; value: string }
  | { kind: "op"; value: "+" | "-" | "*" | "/" | "^" }
  | { kind: "lparen" }
  | { kind: "rparen" };

export interface ParseResult {
  ok: boolean;
  ast: MathAstNode | null;
  error?: string;
}

export interface EquivalenceOptions {
  variables?: string[];
  seed?: string;
  tolerance?: number;
  domainConstraints?: Array<{ var: string; min: number; max: number; exclude?: number[] }>;
}

export interface EquivalenceResult {
  equivalent: boolean;
  validProbes: number;
  submittedAst: MathAstNode | null;
  expectedAst: MathAstNode | null;
  error?: string;
  negated?: boolean;
}

function normalizeUnicodeMath(raw: string): string {
  return raw
    .trim()
    .replace(/[−–—]/g, "-")
    .replace(/[×·•]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/√/g, "sqrt")
    .replace(/π/g, "pi");
}

function isDigitOrDot(ch: string): boolean {
  return (ch >= "0" && ch <= "9") || ch === ".";
}

function isAlpha(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
}

function tokenize(raw: string, varSet: Set<string>): { tokens: Token[]; error?: string } {
  const input = normalizeUnicodeMath(raw);
  if (!input) return { tokens: [], error: "empty" };
  if (input.length > MAX_LEN) return { tokens: [], error: "too_long" };

  const rawTokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    if (isDigitOrDot(ch)) {
      const start = i;
      let dots = 0;
      while (i < input.length && isDigitOrDot(input[i])) {
        if (input[i] === ".") dots += 1;
        i += 1;
      }
      if (dots > 1) return { tokens: [], error: "bad_number" };
      const numStr = input.slice(start, i);
      if (numStr === ".") return { tokens: [], error: "bad_number" };
      const value = Number(numStr);
      if (!Number.isFinite(value)) return { tokens: [], error: "bad_number" };
      rawTokens.push({ kind: "num", value });
    } else if (isAlpha(ch)) {
      const start = i;
      while (i < input.length && isAlpha(input[i])) {
        i += 1;
      }
      const word = input.slice(start, i).toLowerCase();
      if (ALLOWED_FUNCTIONS.has(word) || word === "pi" || word === "e" || varSet.has(word)) {
        rawTokens.push({ kind: "ident", value: word });
      } else {
        // Split implicit product of single-letter variables like "xy" or "ab"
        for (const c of word) {
          rawTokens.push({ kind: "ident", value: c });
        }
      }
    } else if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      rawTokens.push({ kind: "op", value: ch });
      i += 1;
    } else if (ch === "(") {
      rawTokens.push({ kind: "lparen" });
      i += 1;
    } else if (ch === ")") {
      rawTokens.push({ kind: "rparen" });
      i += 1;
    } else {
      return { tokens: [], error: `invalid_char:${ch}` };
    }

    if (rawTokens.length > MAX_TOKENS) {
      return { tokens: [], error: "too_many_tokens" };
    }
  }

  // Insert implicit multiplication tokens
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx += 1) {
    const prev = tokens[tokens.length - 1];
    const curr = rawTokens[idx];
    if (prev && shouldInsertMul(prev, curr)) {
      tokens.push({ kind: "op", value: "*" });
      if (tokens.length > MAX_TOKENS) {
        return { tokens: [], error: "too_many_tokens" };
      }
    }
    tokens.push(curr);
  }

  return { tokens };
}

function shouldInsertMul(prev: Token, curr: Token): boolean {
  const prevIsValue =
    prev.kind === "num" ||
    prev.kind === "rparen" ||
    (prev.kind === "ident" && !ALLOWED_FUNCTIONS.has(prev.value));
  const currIsStart =
    curr.kind === "num" || curr.kind === "ident" || curr.kind === "lparen";
  return prevIsValue && currIsStart;
}

export function parseMathExpr(raw: string, variables?: string[]): ParseResult {
  const varSet = new Set((variables ?? []).map((v) => v.toLowerCase()));
  const { tokens, error } = tokenize(raw, varSet);
  if (error) return { ok: false, ast: null, error };
  if (tokens.length === 0) return { ok: false, ast: null, error: "empty" };

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    const tok = tokens[pos];
    pos += 1;
    return tok;
  }

  function parseAddSub(depth: number): MathAstNode {
    if (depth > MAX_DEPTH) throw new Error("max_depth");
    let left = parseMulDiv(depth + 1);
    while (true) {
      const tok = peek();
      if (tok && tok.kind === "op" && (tok.value === "+" || tok.value === "-")) {
        consume();
        const right = parseMulDiv(depth + 1);
        left = { type: "bin", op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  function parseMulDiv(depth: number): MathAstNode {
    if (depth > MAX_DEPTH) throw new Error("max_depth");
    let left = parseUnary(depth + 1);
    while (true) {
      const tok = peek();
      if (tok && tok.kind === "op" && (tok.value === "*" || tok.value === "/")) {
        consume();
        const right = parseUnary(depth + 1);
        left = { type: "bin", op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  // Unary minus binds looser than exponentiation so -x^2 === -(x^2)
  function parseUnary(depth: number): MathAstNode {
    if (depth > MAX_DEPTH) throw new Error("max_depth");
    const tok = peek();
    if (tok && tok.kind === "op" && tok.value === "-") {
      consume();
      return { type: "neg", arg: parseUnary(depth + 1) };
    }
    if (tok && tok.kind === "op" && tok.value === "+") {
      consume();
      return parseUnary(depth + 1);
    }
    return parsePow(depth + 1);
  }

  // Right-associative ^ so 2^3^2 === 2^(3^2) === 512
  function parsePow(depth: number): MathAstNode {
    if (depth > MAX_DEPTH) throw new Error("max_depth");
    const base = parsePrimary(depth + 1);
    const tok = peek();
    if (tok && tok.kind === "op" && tok.value === "^") {
      consume();
      const exp = parseUnary(depth + 1);
      return { type: "bin", op: "^", left: base, right: exp };
    }
    return base;
  }

  function parsePrimary(depth: number): MathAstNode {
    if (depth > MAX_DEPTH) throw new Error("max_depth");
    const tok = peek();
    if (!tok) throw new Error("unexpected_eof");

    if (tok.kind === "num") {
      consume();
      return { type: "num", value: tok.value };
    }

    if (tok.kind === "lparen") {
      consume();
      const inner = parseAddSub(depth + 1);
      const close = peek();
      if (!close || close.kind !== "rparen") throw new Error("missing_rparen");
      consume();
      return inner;
    }

    if (tok.kind === "ident") {
      consume();
      const name = tok.value;
      if (ALLOWED_FUNCTIONS.has(name)) {
        const next = peek();
        let arg: MathAstNode;
        if (next && next.kind === "lparen") {
          consume();
          arg = parseAddSub(depth + 1);
          const close = peek();
          if (!close || close.kind !== "rparen") throw new Error("missing_rparen");
          consume();
        } else {
          arg = parsePrimary(depth + 1);
        }
        return { type: "fn", name, arg };
      }
      if (!varSet.has(name) && name === "pi") {
        return { type: "const", name: "pi", value: Math.PI };
      }
      if (!varSet.has(name) && name === "e") {
        return { type: "const", name: "e", value: Math.E };
      }
      return { type: "var", name };
    }

    throw new Error("unexpected_token");
  }

  try {
    const ast = parseAddSub(0);
    if (pos !== tokens.length) {
      return { ok: false, ast: null, error: "trailing_tokens" };
    }
    return { ok: true, ast };
  } catch (err) {
    return {
      ok: false,
      ast: null,
      error: err instanceof Error ? err.message : "parse_error",
    };
  }
}

export function evalMathAst(ast: MathAstNode, env: Record<string, number>): number {
  switch (ast.type) {
    case "num":
      return ast.value;
    case "const":
      return ast.value;
    case "var": {
      if (!(ast.name in env)) return Number.NaN;
      return env[ast.name];
    }
    case "neg":
      return -evalMathAst(ast.arg, env);
    case "fn": {
      const v = evalMathAst(ast.arg, env);
      if (!Number.isFinite(v)) return Number.NaN;
      switch (ast.name) {
        case "sqrt":
          return v < 0 ? Number.NaN : Math.sqrt(v);
        case "abs":
          return Math.abs(v);
        case "sin":
          return Math.sin(v);
        case "cos":
          return Math.cos(v);
        case "tan":
          return Math.tan(v);
        case "log":
          return v <= 0 ? Number.NaN : Math.log10(v);
        case "ln":
          return v <= 0 ? Number.NaN : Math.log(v);
        case "exp":
          return Math.exp(v);
        default:
          return Number.NaN;
      }
    }
    case "bin": {
      const l = evalMathAst(ast.left, env);
      const r = evalMathAst(ast.right, env);
      if (!Number.isFinite(l) || !Number.isFinite(r)) return Number.NaN;
      switch (ast.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return r === 0 ? Number.NaN : l / r;
        case "^": {
          if (Math.abs(r) > 100) return Number.NaN;
          return Math.pow(l, r);
        }
      }
    }
  }
}

function collectVariables(ast: MathAstNode, out: Set<string>): void {
  switch (ast.type) {
    case "var":
      out.add(ast.name);
      return;
    case "neg":
    case "fn":
      collectVariables(ast.arg, out);
      return;
    case "bin":
      collectVariables(ast.left, out);
      collectVariables(ast.right, out);
      return;
    default:
      return;
  }
}

export function checkExpressionEquivalence(
  submitted: string,
  expected: string,
  opts: EquivalenceOptions = {},
): EquivalenceResult {
  const vars = opts.variables ?? [];
  const subParsed = parseMathExpr(submitted, vars);
  const expParsed = parseMathExpr(expected, vars);

  if (!subParsed.ok || !subParsed.ast) {
    return {
      equivalent: false,
      validProbes: 0,
      submittedAst: null,
      expectedAst: expParsed.ast,
      error: subParsed.error ?? "syntax_malformed",
    };
  }
  if (!expParsed.ok || !expParsed.ast) {
    return {
      equivalent: false,
      validProbes: 0,
      submittedAst: subParsed.ast,
      expectedAst: null,
      error: expParsed.error ?? "expected_malformed",
    };
  }

  const varSet = new Set(vars.map((v) => v.toLowerCase()));
  collectVariables(expParsed.ast, varSet);
  collectVariables(subParsed.ast, varSet);
  const varList = Array.from(varSet);

  const tol = opts.tolerance ?? 1e-6;
  const rng = createRng(opts.seed ?? `${expected}|eval`);
  const constraintMap = new Map(
    (opts.domainConstraints ?? []).map((c) => [c.var.toLowerCase(), c]),
  );

  // If no variables, evaluate directly once
  if (varList.length === 0) {
    const sv = evalMathAst(subParsed.ast, {});
    const ev = evalMathAst(expParsed.ast, {});
    if (!Number.isFinite(sv) || !Number.isFinite(ev)) {
      return {
        equivalent: false,
        validProbes: 0,
        submittedAst: subParsed.ast,
        expectedAst: expParsed.ast,
      };
    }
    const diff = Math.abs(sv - ev);
    const scale = Math.max(1, Math.abs(ev));
    const equivalent = diff <= tol * scale;
    const negated = !equivalent && Math.abs(sv + ev) <= tol * scale && Math.abs(ev) > tol;
    return {
      equivalent,
      validProbes: 1,
      submittedAst: subParsed.ast,
      expectedAst: expParsed.ast,
      negated,
    };
  }

  let validProbes = 0;
  let matches = 0;
  let negatedMatches = 0;
  const totalProbes = 12;

  for (let p = 0; p < totalProbes; p += 1) {
    const env: Record<string, number> = {};
    for (const v of varList) {
      const constraint = constraintMap.get(v);
      const min = constraint?.min ?? -5;
      const max = constraint?.max ?? 5;
      const exclude = constraint?.exclude ?? [];
      let sample = min + rng() * (max - min);
      if (Math.abs(sample) < 0.15) sample = sample >= 0 ? 0.73 : -0.73;
      if (exclude.some((ex) => Math.abs(ex - sample) < 0.1)) {
        sample += 0.37;
      }
      env[v] = sample;
    }
    const sv = evalMathAst(subParsed.ast, env);
    const ev = evalMathAst(expParsed.ast, env);
    if (!Number.isFinite(sv) || !Number.isFinite(ev)) continue;
    validProbes += 1;
    const scale = Math.max(1, Math.abs(ev));
    if (Math.abs(sv - ev) <= tol * scale) {
      matches += 1;
    } else if (Math.abs(sv + ev) <= tol * scale && Math.abs(ev) > tol) {
      negatedMatches += 1;
    }
  }

  const equivalent = validProbes >= 8 && matches === validProbes;
  const negated = validProbes >= 8 && !equivalent && negatedMatches === validProbes;
  return {
    equivalent,
    validProbes,
    submittedAst: subParsed.ast,
    expectedAst: expParsed.ast,
    negated,
  };
}

export function isAstSimplified(ast: MathAstNode): boolean {
  switch (ast.type) {
    case "num":
    case "var":
    case "const":
      return true;
    case "neg":
      if (ast.arg.type === "neg") return false;
      if (ast.arg.type === "num" && ast.arg.value === 0) return false;
      return isAstSimplified(ast.arg);
    case "fn":
      return isAstSimplified(ast.arg);
    case "bin": {
      const { op, left, right } = ast;
      if (left.type === "num" && right.type === "num") return false;
      if (op === "+" && ((left.type === "num" && left.value === 0) || (right.type === "num" && right.value === 0))) {
        return false;
      }
      if (op === "-" && right.type === "num" && right.value === 0) return false;
      if (op === "*" && (
        (left.type === "num" && (left.value === 0 || left.value === 1)) ||
        (right.type === "num" && (right.value === 0 || right.value === 1))
      )) {
        return false;
      }
      if (op === "/" && right.type === "num" && right.value === 1) return false;
      if (op === "^" && right.type === "num" && (right.value === 0 || right.value === 1)) return false;
      return isAstSimplified(left) && isAstSimplified(right);
    }
  }
}

export function isAstFactored(ast: MathAstNode): boolean {
  if (ast.type === "neg") return isAstFactored(ast.arg);
  if (ast.type === "bin" && ast.op === "*") return true;
  if (
    ast.type === "bin" &&
    ast.op === "^" &&
    ast.right.type === "num" &&
    ast.right.value >= 2 &&
    (ast.left.type === "bin" && (ast.left.op === "+" || ast.left.op === "-" || ast.left.op === "*"))
  ) {
    return true;
  }
  return false;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nodeToMathML(ast: MathAstNode): string {
  switch (ast.type) {
    case "num":
      return `<mn>${escapeXml(String(ast.value))}</mn>`;
    case "var":
      return `<mi>${escapeXml(ast.name)}</mi>`;
    case "const":
      return `<mi>${ast.name === "pi" ? "π" : "e"}</mi>`;
    case "neg":
      return `<mo>-</mo>${nodeToMathML(ast.arg)}`;
    case "fn":
      return `<mrow><mi>${escapeXml(ast.name)}</mi><mo>(</mo>${nodeToMathML(ast.arg)}<mo>)</mo></mrow>`;
    case "bin": {
      if (ast.op === "/") {
        return `<mfrac><mrow>${nodeToMathML(ast.left)}</mrow><mrow>${nodeToMathML(ast.right)}</mrow></mfrac>`;
      }
      if (ast.op === "^") {
        const base =
          ast.left.type === "bin"
            ? `<mrow><mo>(</mo>${nodeToMathML(ast.left)}<mo>)</mo></mrow>`
            : nodeToMathML(ast.left);
        return `<msup>${base}<mrow>${nodeToMathML(ast.right)}</mrow></msup>`;
      }
      const opSymbol = ast.op === "*" ? "·" : ast.op === "-" ? "−" : "+";
      return `<mrow>${nodeToMathML(ast.left)}<mo>${opSymbol}</mo>${nodeToMathML(ast.right)}</mrow>`;
    }
  }
}

export function astToMathML(ast: MathAstNode | null): string | null {
  if (!ast) return null;
  try {
    return `<math xmlns="http://www.w3.org/1998/Math/MathML">${nodeToMathML(ast)}</math>`;
  } catch {
    return null;
  }
}
