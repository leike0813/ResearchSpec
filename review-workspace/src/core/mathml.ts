export type MathAstNode =
  | { type: "mrow"; children: MathAstNode[] }
  | { type: "mi" | "mn" | "mo" | "mtext"; text: string }
  | { type: "mfrac"; num: MathAstNode[]; den: MathAstNode[] }
  | { type: "msqrt"; body: MathAstNode[] }
  | { type: "msub"; base: MathAstNode; sub: MathAstNode[] }
  | { type: "msup"; base: MathAstNode; sup: MathAstNode[] }
  | { type: "msubsup"; base: MathAstNode; sub: MathAstNode[]; sup: MathAstNode[] };

const BACKSLASH = String.fromCharCode(92);
const TEX_OPS = "=+-*/()[].,;:<>|!?%&@#~";
const MATH_COMMANDS: Readonly<Record<string, string>> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", rho: "ρ", sigma: "σ", tau: "τ",
  upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
  Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  cdot: "⋅", times: "×", div: "÷", pm: "±", mp: "∓", le: "≤", leq: "≤",
  ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", equiv: "≡", propto: "∝",
  to: "→", rightarrow: "→", leftarrow: "←", sum: "∑", prod: "∏", int: "∫",
  infty: "∞", partial: "∂", nabla: "∇", in: "∈", notin: "∉", forall: "∀",
  exists: "∃", emptyset: "∅", langle: "⟨", rangle: "⟩",
};

function isSpaceChar(ch: string): boolean {
  return ch !== "" && ch.charCodeAt(0) <= 32;
}

export function parseTex(source: string): { type: "mrow"; children: MathAstNode[] } {
  const text = String(source);
  let index = 0;
  const peek = (): string => (index < text.length ? text.charAt(index) : "");
  const skipSpace = (): void => {
    while (isSpaceChar(peek())) index += 1;
  };
  const readGroup = (): MathAstNode[] => {
    skipSpace();
    if (peek() !== "{") return [readAtom()];
    index += 1;
    const inner = sequence(true);
    if (peek() === "}") index += 1;
    return inner;
  };
  const readAtom = (): MathAstNode => {
    skipSpace();
    const ch = peek();
    if (ch === "") return { type: "mrow", children: [] };
    if (ch === "{") {
      index += 1;
      const group = sequence(true);
      if (peek() === "}") index += 1;
      return { type: "mrow", children: group };
    }
    if (ch === BACKSLASH) return commandAtom();
    const digits = /^[0-9]+(?:[.][0-9]+)?/.exec(text.slice(index));
    if (digits) {
      index += digits[0].length;
      return { type: "mn", text: digits[0] };
    }
    if (/^[A-Za-z]/.test(ch) || (!/^[0-9]/.test(ch) && !TEX_OPS.includes(ch))) {
      index += 1;
      return { type: "mi", text: ch };
    }
    index += 1;
    return { type: "mo", text: ch };
  };
  const commandAtom = (): MathAstNode => {
    const match = /^[A-Za-z]+/.exec(text.slice(index + 1));
    if (!match) {
      const symbol = text.charAt(index + 1);
      index += 2;
      return { type: "mo", text: symbol };
    }
    const name = match[0];
    index += 1 + name.length;
    if (name === "frac" || name === "dfrac" || name === "tfrac") return { type: "mfrac", num: readGroup(), den: readGroup() };
    if (name === "sqrt") return { type: "msqrt", body: readGroup() };
    if (name === "left" || name === "right" || name === "displaystyle" || name === "textstyle" || name === "limits") {
      return { type: "mrow", children: [] };
    }
    if (Object.prototype.hasOwnProperty.call(MATH_COMMANDS, name)) return { type: "mo", text: MATH_COMMANDS[name]! };
    return { type: "mtext", text: BACKSLASH + name };
  };
  const attachScript = (atoms: MathAstNode[], marker: "^" | "_"): void => {
    const base = atoms.pop() ?? { type: "mrow", children: [] };
    const script = [readAtom()];
    const last = atoms[atoms.length - 1];
    if (last && ((marker === "^" && last.type === "msub" && last.base === base) || (marker === "_" && last.type === "msup" && last.base === base))) {
      atoms[atoms.length - 1] = {
        type: "msubsup",
        base,
        sub: marker === "_" ? script : last.type === "msub" ? last.sub : [],
        sup: marker === "^" ? script : last.type === "msup" ? last.sup : [],
      };
      return;
    }
    atoms.push(marker === "^" ? { type: "msup", base, sup: script } : { type: "msub", base, sub: script });
  };
  const sequence = (stopAtBrace: boolean): MathAstNode[] => {
    const atoms: MathAstNode[] = [];
    while (index < text.length) {
      const ch = text.charAt(index);
      if (stopAtBrace && ch === "}") break;
      if (ch === BACKSLASH) {
        atoms.push(commandAtom());
        continue;
      }
      if (ch === "{") {
        index += 1;
        const inner = sequence(true);
        if (peek() === "}") index += 1;
        atoms.push({ type: "mrow", children: inner });
        continue;
      }
      if (ch === "}") {
        index += 1;
        continue;
      }
      if (ch === "^" || ch === "_") {
        index += 1;
        attachScript(atoms, ch);
        continue;
      }
      if (isSpaceChar(ch)) {
        index += 1;
        continue;
      }
      const digits = /^[0-9]+(?:[.][0-9]+)?/.exec(text.slice(index));
      if (digits) {
        index += digits[0].length;
        atoms.push({ type: "mn", text: digits[0] });
        continue;
      }
      if (TEX_OPS.includes(ch)) {
        index += 1;
        atoms.push({ type: "mo", text: ch });
        continue;
      }
      let run = "";
      while (index < text.length) {
        const next = text.charAt(index);
        if (next === BACKSLASH || next === "{" || next === "}" || next === "^" || next === "_" || isSpaceChar(next) || TEX_OPS.includes(next)) {
          break;
        }
        run += next;
        index += 1;
      }
      atoms.push({ type: /^[0-9]/.test(run) ? "mn" : "mi", text: run });
    }
    return atoms;
  };
  return { type: "mrow", children: sequence(false) };
}

const MATH_NS = "http://www.w3.org/1998/Math/MathML";
const SAFE_MATH_TAGS = new Set(
  "math mrow mi mn mo mtext ms mspace mfrac mroot msqrt msub msup msubsup mover munder munderover mtable mtr mtd mpadded mstyle mphantom menclose mmultiscripts mprescripts none semantics".split(
    " ",
  ),
);
const SAFE_MATH_ATTRS = new Set(
  "mathvariant mathsize displaystyle scriptlevel accent accentunder fence separator stretchy symmetric movablelimits largeop lspace rspace linethickness width height depth voffset rowspacing columnspacing columnalign rowalign notation minsize maxsize".split(
    " ",
  ),
);

function buildMathAstDom(node: MathAstNode): Element {
  const el = document.createElementNS(MATH_NS, node.type);
  if (node.type === "mi" || node.type === "mn" || node.type === "mo" || node.type === "mtext") {
    el.append(document.createTextNode(node.text));
    return el;
  }
  const wrapRow = (nodes: MathAstNode[]): MathAstNode => ({ type: "mrow", children: nodes });
  const children: MathAstNode[] =
    node.type === "mfrac"
      ? [wrapRow(node.num), wrapRow(node.den)]
      : node.type === "msqrt"
        ? [wrapRow(node.body)]
        : node.type === "msub"
          ? [node.base, wrapRow(node.sub)]
          : node.type === "msup"
            ? [node.base, wrapRow(node.sup)]
            : node.type === "msubsup"
              ? [node.base, wrapRow(node.sub), wrapRow(node.sup)]
              : node.type === "mrow"
                ? node.children
                : [];
  for (const child of children) el.append(buildMathAstDom(child));
  return el;
}

export function buildSafeMathElement(block: { text: string; mathml?: string; display?: boolean }, isInline: boolean): Element | null {
  if (block.mathml && block.mathml.length <= 65536 && !block.mathml.includes("<!")) {
    try {
      const parsed = new DOMParser().parseFromString(block.mathml, "application/xml").documentElement;
      if (parsed && parsed.localName === "math") {
        const cloneSafe = (node: ChildNode, depth: number): Node => {
          if (node.nodeType === 3) return document.createTextNode(node.nodeValue ?? "");
          if (node.nodeType !== 1 || depth > 80) throw new Error("Unsupported MathML");
          const elem = node as Element;
          if (!SAFE_MATH_TAGS.has(elem.localName)) throw new Error("Unsupported MathML tag");
          const safe = document.createElementNS(MATH_NS, elem.localName);
          for (const attr of Array.from(elem.attributes)) {
            if (SAFE_MATH_ATTRS.has(attr.name)) safe.setAttribute(attr.name, attr.value);
          }
          for (const child of Array.from(elem.childNodes)) {
            if (child.nodeType === 1 && (child as Element).localName === "annotation") continue;
            safe.append(cloneSafe(child, depth + 1));
          }
          return safe;
        };
        const out = cloneSafe(parsed, 0) as Element;
        out.setAttribute("class", "math-render");
        out.setAttribute("display", isInline ? "inline" : "block");
        return out;
      }
    } catch {
      /* Fallback below */
    }
  }
  if (block.display === undefined && !block.mathml && block.text.length < 4096) {
    try {
      const math = document.createElementNS(MATH_NS, "math");
      math.append(buildMathAstDom(parseTex(block.text)));
      math.setAttribute("class", "math-render");
      math.setAttribute("display", isInline ? "inline" : "block");
      return math;
    } catch {
      return null;
    }
  }
  return null;
}
