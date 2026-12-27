import { STABLE_ID, STANDALONE_MANUSCRIPT_ID } from "../../../src/core/contracts/identifiers";
import { pdfContractErrors } from "../../../src/review-workspace/pdf-contract";
import { assessmentErrors, reviewRoundErrors, type Assessment } from "../../../src/review-workspace/round-contract";
import { validateFlowTextAnchor } from "./flow-anchor";
import { isValidImageAnchor } from "./image-mark-math";
import type {
  CommentAnchor,
  ItemDecisionDraft,
  ReviewBlock,
  ReviewDisposition,
  ReviewResultV2,
  ReviewWorkspaceV2,
  TextAnchor,
  UserComment,
  WholeAnchor,
} from "./types";

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const HASH_RE = /^[a-f0-9]{64}$/;
const BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const ISO_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})$/;
const ADAPTERS = ["annotation-intake", "paper-humanizer", "review-response"] as const;
const FORMATS = ["markdown", "quarto", "latex", "latex-project", "plain", "qmd", "html", "docx", "pdf"] as const;
const BLOCK_KINDS = ["heading", "paragraph", "table-cell", "footnote", "bibliography", "code", "raw-source", "formula", "image", "citation"] as const;
const MARKS = ["strong", "emphasis", "code", "link", "subscript", "superscript"] as const;
const MIMES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
export const DISPOSITIONS: readonly ReviewDisposition[] = ["pending", "include", "exclude", "revise", "defer"];
const FORMAL_ACTIONS = ["none", "gate", "decision"] as const;
const TARGET_KINDS = ["document", "section", "block", "quote", "locator"] as const;
const WORKSPACE_KEYS = ["schema_version", "workspace_id", "snapshot_id", "adapter", "title", "source", "document", "assets", "items", "workflow"] as const;
const BLOCK_KEYS = ["id", "kind", "text", "runs", "level", "source_path", "resource_id", "note", "flow", "table", "display", "mathml", "list_item"] as const;
const REQUIRED_BLOCK_KEYS = ["id", "kind", "text", "level", "source_path", "resource_id", "note"] as const;

export const WHOLE_KINDS: ReadonlySet<string> = new Set(["formula", "image", "citation"]);

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function isId(value: unknown): value is string {
  return typeof value === "string" && ID_RE.test(value);
}
function isHash(value: unknown): value is string {
  return typeof value === "string" && HASH_RE.test(value);
}
export function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}
function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function isRelativePath(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.charAt(0) !== "/" && !value.split(/[\\/]/).includes("..");
}
function rejectUnknown(value: Record<string, unknown>, allowed: readonly string[], path: string, errors: string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) errors.push(`${path}.${key} 不是该契约允许的字段。`);
  }
}
function requireKeys(value: Record<string, unknown>, keys: readonly string[], path: string, errors: string[]): void {
  for (const key of keys) {
    if (!(key in value)) errors.push(`${path} 缺少字段 ${key}。`);
  }
}

function validateTarget(target: unknown, path: string, errors: string[]): void {
  if (!isObject(target)) {
    errors.push(`${path} 必须是对象。`);
    return;
  }
  if (typeof target.kind !== "string" || !(TARGET_KINDS as readonly string[]).includes(target.kind)) {
    errors.push(`${path}.kind 不受支持。`);
    return;
  }
  if (target.kind === "document") {
    rejectUnknown(target, ["kind"], path, errors);
    return;
  }
  if (target.kind === "section") {
    rejectUnknown(target, ["kind", "heading"], path, errors);
    if (!isNonEmpty(target.heading)) errors.push(`${path}.heading 必须是非空字符串。`);
    return;
  }
  if (target.kind === "block") {
    rejectUnknown(target, ["kind", "block_id", "block_sha256"], path, errors);
    if (!isId(target.block_id)) errors.push(`${path}.block_id 无效。`);
    if (!isHash(target.block_sha256)) errors.push(`${path}.block_sha256 必须是 64 位十六进制。`);
    return;
  }
  if (target.kind === "quote") {
    rejectUnknown(target, ["kind", "block_id", "block_sha256", "exact_quote", "prefix", "suffix"], path, errors);
    if (!isId(target.block_id)) errors.push(`${path}.block_id 无效。`);
    if (!isHash(target.block_sha256)) errors.push(`${path}.block_sha256 必须是 64 位十六进制。`);
    if (typeof target.exact_quote !== "string" || target.exact_quote.length === 0) errors.push(`${path}.exact_quote 必须非空。`);
    if (typeof target.prefix !== "string" || typeof target.suffix !== "string") errors.push(`${path} 上下文必须是字符串。`);
    return;
  }
  rejectUnknown(target, ["kind", "label"], path, errors);
  if (!isNonEmpty(target.label)) errors.push(`${path}.label 必须是非空字符串。`);
}

function normalizeWorkspace(value: ReviewWorkspaceV2): ReviewWorkspaceV2 {
  const blocks = value.document.blocks.map((block) => (block.runs === undefined ? { ...block, runs: [] } : block));
  return { ...value, document: { ...value.document, blocks } };
}

export function validateWorkspace(value: unknown): ReviewWorkspaceV2 {
  const errors: string[] = [];
  if (!isObject(value)) throw new Error("工作区必须是一个 JSON 对象。");
  rejectUnknown(value, [...WORKSPACE_KEYS, "manuscript", "round"], "workspace", errors);
  requireKeys(value, WORKSPACE_KEYS, "workspace", errors);
  if (value.manuscript !== undefined) {
    if (!isObject(value.manuscript)) throw new Error("稿件引用必须是对象。");
    rejectUnknown(value.manuscript, ["origin", "manuscript_id"], "manuscript", errors);
    const { origin, manuscript_id: id } = value.manuscript;
    if (typeof id !== "string" || !(origin === "spec" ? STABLE_ID.test(id) && !id.includes("..")
      : origin === "standalone" && STANDALONE_MANUSCRIPT_ID.test(id))) errors.push("稿件来源或标识无效。");
  }
  if (value.schema_version !== "2") errors.push('schema_version 必须为 "2"。');
  if (!isId(value.workspace_id)) errors.push("workspace_id 无效。");
  if (!isId(value.snapshot_id)) errors.push("snapshot_id 无效。");
  if (value.round !== undefined) {
    errors.push(...reviewRoundErrors(value.round, {
      blocks: isObject(value.document) ? value.document.blocks : undefined,
      hasManuscript: value.manuscript !== undefined,
      workspaceId: typeof value.workspace_id === "string" ? value.workspace_id : undefined,
      snapshotId: typeof value.snapshot_id === "string" ? value.snapshot_id : undefined,
    }));
  }
  if (typeof value.adapter !== "string" || !(ADAPTERS as readonly string[]).includes(value.adapter)) errors.push("adapter 不受支持。");
  if (!isNonEmpty(value.title)) errors.push("title 必须是非空字符串。");

  const sourcePaths: string[] = [];
  if (!isObject(value.source)) {
    errors.push("source 必须是对象。");
  } else {
    rejectUnknown(value.source, ["format", "entry_path", "files", "capture_limitations"], "source", errors);
    requireKeys(value.source, ["format", "entry_path", "files", "capture_limitations"], "source", errors);
    if (typeof value.source.format !== "string" || !(FORMATS as readonly string[]).includes(value.source.format)) {
      errors.push("source.format 不受支持。");
    }
    if (!isRelativePath(value.source.entry_path)) errors.push("source.entry_path 必须是相对路径。");
    if (!Array.isArray(value.source.files) || value.source.files.length === 0) {
      errors.push("source.files 至少需要一个文件。");
    } else {
      value.source.files.forEach((file, index) => {
        const p = `source.files[${index}]`;
        if (!isObject(file)) {
          errors.push(`${p} 必须是对象。`);
          return;
        }
        rejectUnknown(file, ["path", "sha256"], p, errors);
        requireKeys(file, ["path", "sha256"], p, errors);
        if (!isRelativePath(file.path)) errors.push(`${p}.path 必须是相对路径。`);
        else sourcePaths.push(file.path);
        if (!isHash(file.sha256)) errors.push(`${p}.sha256 必须是 64 位十六进制。`);
      });
      if (new Set(sourcePaths).size !== sourcePaths.length) errors.push("source.files 存在重复路径。");
      if (typeof value.source.entry_path === "string" && !sourcePaths.includes(value.source.entry_path)) {
        errors.push("source.entry_path 必须在 source.files 中。");
      }
    }
    if (!isStringArray(value.source.capture_limitations)) errors.push("source.capture_limitations 必须是字符串数组。");
  }

  const blockRefs: Array<{ index: number; id: unknown; kind: unknown; resource_id: unknown; source_path: unknown }> = [];
  if (!isObject(value.document) || !Array.isArray(value.document.blocks) || value.document.blocks.length === 0) {
    errors.push("document.blocks 至少需要一个块。");
  } else {
    rejectUnknown(value.document, ["blocks", "pdf", "item_locations", "comparison", "bilingual"], "document", errors);
    const validIndex = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
    value.document.blocks.forEach((block, index) => {
      const p = `document.blocks[${index}]`;
      if (!isObject(block)) {
        errors.push(`${p} 必须是对象。`);
        return;
      }
      rejectUnknown(block, BLOCK_KEYS, p, errors);
      requireKeys(block, REQUIRED_BLOCK_KEYS, p, errors);
      if (!isId(block.id)) errors.push(`${p}.id 无效。`);
      if (typeof block.kind !== "string" || !(BLOCK_KINDS as readonly string[]).includes(block.kind)) errors.push(`${p}.kind 不受支持。`);
      if (typeof block.text !== "string") errors.push(`${p}.text 必须是字符串。`);
      if (block.flow !== undefined && !validIndex(block.flow)) errors.push(`${p} 段落标识无效`);
      if (block.list_item !== undefined && block.list_item !== true) errors.push(`${p} 列表标识无效`);
      if (block.table !== undefined) {
        const t = block.table;
        if (!isObject(t) || ![t.id, t.row, t.column].every(validIndex) || typeof t.header !== "boolean") {
          errors.push(`${p} 表格坐标无效`);
        } else {
          rejectUnknown(t, ["id", "row", "column", "header", "rowspan", "colspan"], p, errors);
          for (const span of [t.rowspan, t.colspan]) {
            if (span !== undefined && (!validIndex(span) || span < 1 || span > 1000)) errors.push(`${p} 表格跨度无效`);
          }
        }
      }
      if (block.display !== undefined && (block.kind !== "formula" || typeof block.display !== "boolean")) errors.push(`${p} 公式类型无效`);
      if (block.mathml !== undefined && (block.kind !== "formula" || typeof block.mathml !== "string")) errors.push(`${p} 数学内容无效`);
      const runs = block.runs === undefined ? [] : block.runs;
      if (!Array.isArray(runs)) {
        errors.push(`${p}.runs 必须是数组。`);
      } else {
        let joined = "";
        runs.forEach((run, runIndex) => {
          const rp = `${p}.runs[${runIndex}]`;
          if (!isObject(run)) {
            errors.push(`${rp} 必须是对象。`);
            return;
          }
          rejectUnknown(run, ["text", "marks"], rp, errors);
          requireKeys(run, ["text", "marks"], rp, errors);
          if (typeof run.text !== "string") errors.push(`${rp}.text 必须是字符串。`);
          else joined += run.text;
          if (!Array.isArray(run.marks) || run.marks.some((mark) => typeof mark !== "string" || !(MARKS as readonly string[]).includes(mark))) {
            errors.push(`${rp}.marks 包含不支持的标记。`);
          }
        });
        if (runs.length > 0 && joined !== block.text) errors.push(`${p}.runs 拼接必须等于 text。`);
      }
      if (block.level !== null && !(typeof block.level === "number" && Number.isInteger(block.level) && block.level >= 1 && block.level <= 6)) {
        errors.push(`${p}.level 必须为 null 或 1 到 6。`);
      }
      if ((block.kind === "heading") !== (block.level !== null)) errors.push(`${p} 只有标题块可以带 level。`);
      if (block.source_path !== null && !isRelativePath(block.source_path)) errors.push(`${p}.source_path 必须是相对路径或 null。`);
      if (block.resource_id !== null && !isId(block.resource_id)) errors.push(`${p}.resource_id 无效。`);
      if (block.kind === "image" && !block.resource_id) errors.push(`${p} 图片块必须带 resource_id。`);
      if (!isNullableString(block.note)) errors.push(`${p}.note 必须是字符串或 null。`);
      blockRefs.push({ index, id: block.id, kind: block.kind, resource_id: block.resource_id ?? null, source_path: block.source_path });
    });
    const blockIds = value.document.blocks.map((block) => (isObject(block) ? block.id : undefined));
    if (new Set(blockIds).size !== blockIds.length) errors.push("document.blocks 存在重复 ID。");
  }

  const assetIds: string[] = [];
  if (!Array.isArray(value.assets)) {
    errors.push("assets 必须是数组。");
  } else {
    value.assets.forEach((asset, index) => {
      const p = `assets[${index}]`;
      if (!isObject(asset)) {
        errors.push(`${p} 必须是对象。`);
        return;
      }
      rejectUnknown(asset, ["id", "mime", "base64", "source_path"], p, errors);
      requireKeys(asset, ["id", "mime", "base64", "source_path"], p, errors);
      if (!isId(asset.id)) errors.push(`${p}.id 无效。`);
      else assetIds.push(asset.id);
      if (typeof asset.mime !== "string" || !(MIMES as readonly string[]).includes(asset.mime)) errors.push(`${p}.mime 不受支持。`);
      if (typeof asset.base64 !== "string" || !BASE64_RE.test(asset.base64)) errors.push(`${p}.base64 不是合法的 base64。`);
      if (asset.source_path !== null && !isRelativePath(asset.source_path)) errors.push(`${p}.source_path 必须是相对路径或 null。`);
    });
    if (new Set(assetIds).size !== assetIds.length) errors.push("assets 存在重复 ID。");
  }

  const itemIds: string[] = [];
  if (!Array.isArray(value.items)) {
    errors.push("items 必须是数组。");
  } else {
    value.items.forEach((item, index) => {
      const p = `items[${index}]`;
      if (!isObject(item)) {
        errors.push(`${p} 必须是对象。`);
        return;
      }
      rejectUnknown(item, ["item_id", "title", "source_text", "source_pointer", "target", "recommendation", "initial_disposition", "metadata"], p, errors);
      requireKeys(item, ["item_id", "title", "source_text", "source_pointer", "target", "recommendation", "initial_disposition", "metadata"], p, errors);
      if (!isId(item.item_id)) errors.push(`${p}.item_id 无效。`);
      else itemIds.push(item.item_id);
      if (!isNonEmpty(item.title)) errors.push(`${p}.title 必须非空。`);
      if (typeof item.source_text !== "string" || item.source_text.length === 0) errors.push(`${p}.source_text 必须非空。`);
      if (typeof item.source_pointer !== "string") errors.push(`${p}.source_pointer 必须是字符串。`);
      validateTarget(item.target, `${p}.target`, errors);
      if (!isObject(item.recommendation)) {
        errors.push(`${p}.recommendation 必须是对象。`);
      } else {
        rejectUnknown(item.recommendation, ["action", "rationale", "proposed_text", "risk"], `${p}.recommendation`, errors);
        requireKeys(item.recommendation, ["action", "rationale", "proposed_text", "risk"], `${p}.recommendation`, errors);
        if (!isNonEmpty(item.recommendation.action)) errors.push(`${p}.recommendation.action 必须非空。`);
        if (!isNonEmpty(item.recommendation.rationale)) errors.push(`${p}.recommendation.rationale 必须非空。`);
        if (!isNonEmpty(item.recommendation.risk)) errors.push(`${p}.recommendation.risk 必须非空。`);
        if (!isNullableString(item.recommendation.proposed_text)) errors.push(`${p}.recommendation.proposed_text 必须是字符串或 null。`);
      }
      if (typeof item.initial_disposition !== "string" || !(DISPOSITIONS as readonly string[]).includes(item.initial_disposition)) {
        errors.push(`${p}.initial_disposition 不受支持。`);
      }
      if (!isObject(item.metadata)) errors.push(`${p}.metadata 必须是对象。`);
    });
    if (new Set(itemIds).size !== itemIds.length) errors.push("items 存在重复 item_id。");
  }

  if (!isObject(value.workflow)) {
    errors.push("workflow 必须是对象。");
  } else {
    rejectUnknown(value.workflow, ["selector", "formal_action", "mutation_authority", "handoff_instruction"], "workflow", errors);
    requireKeys(value.workflow, ["selector", "formal_action", "mutation_authority", "handoff_instruction"], "workflow", errors);
    if (!isNullableString(value.workflow.selector)) errors.push("workflow.selector 必须是字符串或 null。");
    if (typeof value.workflow.formal_action !== "string" || !(FORMAL_ACTIONS as readonly string[]).includes(value.workflow.formal_action)) {
      errors.push("workflow.formal_action 不受支持。");
    }
    if (value.workflow.mutation_authority !== "researchspec-cli-only") errors.push("workflow.mutation_authority 必须是 researchspec-cli-only。");
    if (!isNonEmpty(value.workflow.handoff_instruction)) errors.push("workflow.handoff_instruction 必须非空。");
  }

  const doc = isObject(value.document) ? value.document : null;
  const rawPdf = doc?.pdf;
  const virtualImageIds = new Set<string>();
  if (isObject(rawPdf) && Array.isArray(rawPdf.pages)) {
    for (const page of rawPdf.pages) {
      if (isObject(page) && typeof page.image_id === "string") virtualImageIds.add(page.image_id);
    }
  }

  const assetSet = new Set(assetIds);
  const pathSet = new Set(sourcePaths);
  for (const ref of blockRefs) {
    const p = `document.blocks[${ref.index}]`;
    const virtualImage = ref.kind === "image" && typeof ref.id === "string" && virtualImageIds.has(ref.id);
    if (ref.kind === "image" && typeof ref.resource_id === "string" && !assetSet.has(ref.resource_id) && !virtualImage) {
      errors.push(`${p} 引用的图片资源不存在。`);
    }
    if (typeof ref.source_path === "string" && !pathSet.has(ref.source_path)) {
      errors.push(`${p}.source_path 不在冻结来源中。`);
    }
  }
  if (Array.isArray(value.assets)) {
    value.assets.forEach((asset, index) => {
      if (isObject(asset) && typeof asset.source_path === "string" && !pathSet.has(asset.source_path)) {
        errors.push(`assets[${index}].source_path 不在冻结来源中。`);
      }
    });
  }

  const displayBlocks = doc && Array.isArray(doc.blocks) ? doc.blocks : [];
  if (doc && doc.item_locations !== undefined) {
    if (!Array.isArray(doc.item_locations)) {
      errors.push("document.item_locations 必须是数组。");
    } else {
      const locationIds: unknown[] = [];
      doc.item_locations.forEach((location, index) => {
        const where = `document.item_locations[${index}]`;
        if (!isObject(location)) {
          errors.push(`${where} 必须是对象。`);
          return;
        }
        rejectUnknown(location, ["item_id", "block_id", "start", "end"], where, errors);
        requireKeys(location, ["item_id", "block_id", "start", "end"], where, errors);
        locationIds.push(location.item_id);
        const item = Array.isArray(value.items) ? value.items.find((entry) => isObject(entry) && entry.item_id === location.item_id) : null;
        const block = displayBlocks.find((entry) => isObject(entry) && entry.id === location.block_id);
        if (
          !isObject(item) ||
          !isObject(block) ||
          typeof block.text !== "string" ||
          typeof location.start !== "number" ||
          typeof location.end !== "number" ||
          !Number.isInteger(location.start) ||
          !Number.isInteger(location.end) ||
          location.start < 0 ||
          location.end < location.start ||
          location.end > block.text.length
        ) {
          errors.push(`${where} 无效。`);
          return;
        }
        if (isObject(item.target) && item.target.kind === "quote" && block.text.slice(location.start, location.end) !== item.target.exact_quote) {
          errors.push(`${where} 与原选文不一致。`);
        }
        if (isObject(item.target) && item.target.kind === "section" && (block.kind !== "heading" || block.text !== item.target.heading)) {
          errors.push(`${where} 与章节不一致。`);
        }
      });
      if (new Set(locationIds).size !== locationIds.length) errors.push("document.item_locations 存在重复 item_id。");
    }
  }

  if (doc && doc.bilingual !== undefined) {
    const pair = doc.bilingual;
    const isLang = (tag: unknown): tag is string => typeof tag === "string" && /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(tag);
    const entryPath = isObject(value.source) ? value.source.entry_path : null;
    if (
      !isObject(pair) ||
      doc.comparison !== undefined ||
      !isLang(pair.source_language) ||
      !isLang(pair.translation_language) ||
      pair.source_language.toLowerCase() === pair.translation_language.toLowerCase() ||
      typeof pair.translation_path !== "string" ||
      !pathSet.has(pair.translation_path) ||
      pair.translation_path === entryPath ||
      !Array.isArray(pair.rows) ||
      !pair.rows.length
    ) {
      errors.push("双语审阅信息无效");
    } else {
      rejectUnknown(pair, ["source_language", "translation_language", "translation_path", "rows"], "document.bilingual", errors);
      let biIndex = 0;
      for (const side of ["source", "translation"] as const) {
        const file = side === "source" ? entryPath : pair.translation_path;
        for (const row of pair.rows) {
          if (!isObject(row) || !isStringArray(row[side]) || !row[side].length) {
            errors.push("双语段落缺少对应内容");
            continue;
          }
          rejectUnknown(row, ["source", "translation"], "document.bilingual.rows", errors);
          for (const id of row[side]) {
            const block = displayBlocks[biIndex++];
            if (!isObject(block) || block.id !== id || block.source_path !== file) {
              errors.push("双语段落顺序或来源无效");
            }
          }
        }
      }
      if (biIndex !== displayBlocks.length) errors.push("双语审阅含未配对内容");
    }
  }

  if (doc && doc.comparison !== undefined) {
    const comparison = doc.comparison;
    if (!isObject(comparison)) {
      errors.push("document.comparison 必须是对象。");
    } else {
      rejectUnknown(comparison, ["base_path", "rows"], "document.comparison", errors);
      requireKeys(comparison, ["base_path", "rows"], "document.comparison", errors);
      const entryPath = isObject(value.source) ? value.source.entry_path : null;
      if (
        value.adapter !== "paper-humanizer" ||
        !isRelativePath(comparison.base_path) ||
        comparison.base_path === entryPath ||
        !pathSet.has(comparison.base_path)
      ) {
        errors.push("document.comparison.base_path 无效。");
      }
      if (!Array.isArray(comparison.rows) || comparison.rows.length === 0) {
        errors.push("document.comparison.rows 不能为空。");
      } else {
        const beforeIds: unknown[] = [];
        const afterIds: unknown[] = [];
        const rows = comparison.rows;
        rows.forEach((row, index) => {
          const where = `document.comparison.rows[${index}]`;
          if (!isObject(row)) {
            errors.push(`${where} 必须是对象。`);
            return;
          }
          rejectUnknown(row, ["before_block_id", "after_block_id"], where, errors);
          requireKeys(row, ["before_block_id", "after_block_id"], where, errors);
          beforeIds.push(row.before_block_id);
          afterIds.push(row.after_block_id);
          const base = displayBlocks[index];
          const candidate = displayBlocks[index + rows.length];
          if (
            !isObject(base) ||
            !isObject(candidate) ||
            base.id !== row.before_block_id ||
            candidate.id !== row.after_block_id ||
            base.kind !== candidate.kind ||
            base.level !== candidate.level ||
            base.source_path !== comparison.base_path ||
            candidate.source_path !== entryPath
          ) {
            errors.push(`${where} 配对无效。`);
          }
        });
        if (new Set([...beforeIds, ...afterIds]).size !== displayBlocks.length || beforeIds.length + afterIds.length !== displayBlocks.length) {
          errors.push("document.comparison.rows 必须覆盖每个块一次。");
        }
      }
    }
  }

  if (rawPdf !== undefined) {
    const files: unknown[] = isObject(value.source) && Array.isArray(value.source.files) ? value.source.files : [];
    for (const issue of pdfContractErrors(rawPdf, {
      blocks: Array.isArray(doc?.blocks) ? doc.blocks : [],
      files,
      source: value.source, assetIds,
    })) {
      const suffix = issue.path.length > 0 ? `.${issue.path.join(".")}` : "";
      errors.push(`document.pdf${suffix} ${issue.message}`);
    }
  }

  if (errors.length > 0) throw new Error(errors.slice(0, 6).join("；"));
  return normalizeWorkspace(value as unknown as ReviewWorkspaceV2);
}

export function quoteContext(text: string, start: number, end: number) {
  return {
    start,
    end,
    exact_quote: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - 24), start),
    suffix: text.slice(end, end + 24),
  };
}

export function makeTextAnchor(block: ReviewBlock, start: number, end: number, snapshotId: string): TextAnchor {
  const ctx = quoteContext(block.text, start, end);
  return {
    kind: "text",
    snapshot_id: snapshotId,
    block_id: block.id,
    start: ctx.start,
    end: ctx.end,
    exact_quote: ctx.exact_quote,
    prefix: ctx.prefix,
    suffix: ctx.suffix,
  };
}

export function makeWholeAnchor(block: ReviewBlock, snapshotId: string): WholeAnchor {
  return {
    kind: "whole",
    snapshot_id: snapshotId,
    block_id: block.id,
    exact_quote: block.text,
    prefix: "",
    suffix: "",
    resource_id: block.resource_id ?? null,
  };
}

export function isDraftAnchorUsable(anchor: unknown, workspace: ReviewWorkspaceV2): anchor is CommentAnchor {
  const { snapshot_id: snapshotId, document } = workspace;
  if (!isObject(anchor) || anchor.snapshot_id !== snapshotId || typeof anchor.block_id !== "string") return false;
  const block = document.blocks.find(b => b.id === anchor.block_id);
  if (!block) return false;
  if (anchor.kind === "image") return isValidImageAnchor(anchor, block, snapshotId);
  if (anchor.kind === "whole") return anchor.exact_quote === block.text;
  if (anchor.kind !== "text") return false;
  if (typeof anchor.start !== "number" || typeof anchor.end !== "number" || !isNonEmpty(anchor.exact_quote)) return false;
  if (typeof anchor.prefix !== "string" || typeof anchor.suffix !== "string") return false;
  if (anchor.end_block_id !== undefined && !isId(anchor.end_block_id)) return false;
  return validateFlowTextAnchor(document.blocks, anchor as unknown as TextAnchor, snapshotId, { allowAdjacentParagraphs: true, document }) === null;
}

export function isUsableComment(comment: unknown, workspace: ReviewWorkspaceV2): comment is UserComment {
  return isObject(comment) && isId(comment.comment_id) && comment.origin === "user" &&
    typeof comment.body === "string" && isDraftAnchorUsable(comment.anchor, workspace);
}

export function buildResult(
  workspace: ReviewWorkspaceV2,
  draft: {
    export_revision: number;
    overall_note: string;
    decisions: Record<string, ItemDecisionDraft>;
    comments: UserComment[];
    assessments?: Assessment[];
  },
  exportedAt: string,
): ReviewResultV2 {
  const decisions = workspace.items.map((item) => {
    const decision = draft.decisions[item.item_id];
    return {
      item_id: item.item_id,
      disposition: decision && DISPOSITIONS.includes(decision.disposition) ? decision.disposition : item.initial_disposition,
      note: decision && typeof decision.note === "string" ? decision.note : "",
      proposed_text: decision && "proposed_text" in decision ? decision.proposed_text : item.recommendation.proposed_text,
    };
  });
  const result: ReviewResultV2 = {
    schema_version: "2",
    workspace,
    snapshot_id: workspace.snapshot_id,
    export_revision: Number.isInteger(draft.export_revision) && draft.export_revision >= 1 ? draft.export_revision : 1,
    decisions,
    comments: draft.comments.map((comment) => ({
      comment_id: comment.comment_id,
      origin: "user" as const,
      body: comment.body,
      anchor: comment.anchor,
    })),
    overall_note: typeof draft.overall_note === "string" ? draft.overall_note : "",
    exported_at: exportedAt,
  };
  if (workspace.round) result.assessments = draft.assessments ?? [];
  return result;
}

function validateAnchor(
  anchor: unknown,
  path: string,
  blocks: Record<string, ReviewBlock>,
  blockList: readonly ReviewBlock[],
  snapshotId: string,
  document: ReviewWorkspaceV2["document"],
  errors: string[],
): void {
  if (!isObject(anchor)) {
    errors.push(`${path} 必须是对象。`);
    return;
  }
  if (anchor.kind === "image") {
    if (!isValidImageAnchor(anchor, typeof anchor.block_id === "string" ? blocks[anchor.block_id] : undefined, snapshotId)) {
      errors.push(`${path} 图片标记或目标无效。`);
    }
    return;
  }
  if (anchor.kind === "text") {
    rejectUnknown(anchor, ["kind", "snapshot_id", "block_id", "end_block_id", "start", "end", "exact_quote", "prefix", "suffix"], path, errors);
    if (!isNonEmpty(anchor.exact_quote)) errors.push(`${path}.exact_quote 必须非空。`);
    if (typeof anchor.prefix !== "string" || typeof anchor.suffix !== "string") errors.push(`${path} 上下文必须是字符串。`);
    if (anchor.end_block_id !== undefined && !isId(anchor.end_block_id)) errors.push(`${path}.end_block_id 无效。`);
  } else if (anchor.kind === "whole") {
    rejectUnknown(anchor, ["kind", "snapshot_id", "block_id", "exact_quote", "prefix", "suffix", "resource_id"], path, errors);
    if (typeof anchor.exact_quote !== "string") errors.push(`${path}.exact_quote 必须是字符串。`);
    if (typeof anchor.prefix !== "string" || typeof anchor.suffix !== "string") errors.push(`${path} 上下文必须是字符串。`);
  } else {
    errors.push(`${path}.kind 不受支持。`);
    return;
  }
  if (anchor.snapshot_id !== snapshotId) errors.push(`${path} 指向的冻结快照已不匹配。`);
  const block = typeof anchor.block_id === "string" ? blocks[anchor.block_id] : undefined;
  if (!block) {
    errors.push(`${path} 指向不存在的块。`);
    return;
  }
  if (anchor.kind === "text") {
    const flowError = validateFlowTextAnchor(blockList, anchor as unknown as TextAnchor, snapshotId, { allowAdjacentParagraphs: true, document });
    if (flowError) errors.push(`${path} ${flowError}`);
  } else {
    if (anchor.exact_quote !== block.text) errors.push(`${path} 整体批注文本必须等于块文本。`);
    const anchorResource = anchor.resource_id ?? null;
    const blockResource = block.resource_id ?? null;
    if (anchorResource !== blockResource) errors.push(`${path} 资源标识必须与块一致。`);
  }
}

export function validateResult(result: unknown): ReviewResultV2 {
  const errors: string[] = [];
  if (!isObject(result)) throw new Error("审阅结果必须是对象。");
  rejectUnknown(result, ["schema_version", "workspace", "snapshot_id", "export_revision", "decisions", "comments", "assessments", "overall_note", "exported_at"], "result", errors);
  requireKeys(result, ["schema_version", "workspace", "snapshot_id", "export_revision", "decisions", "comments", "overall_note", "exported_at"], "result", errors);
  if (result.schema_version !== "2") errors.push('result.schema_version 必须为 "2"。');
  if (typeof result.export_revision !== "number" || !Number.isInteger(result.export_revision) || result.export_revision < 1) {
    errors.push("export_revision 必须是不小于 1 的整数。");
  }
  if (typeof result.exported_at !== "string" || !ISO_RE.test(result.exported_at)) errors.push("exported_at 必须是带时区的 ISO 时间。");
  if (typeof result.overall_note !== "string") errors.push("overall_note 必须是字符串。");
  if (errors.length > 0) throw new Error(errors.join("；"));

  const workspace = validateWorkspace(result.workspace);
  if (result.snapshot_id !== workspace.snapshot_id) errors.push("snapshot_id 必须与工作区一致。");
  errors.push(...assessmentErrors(result.assessments, { round: workspace.round, present: Object.hasOwn(result, "assessments") }));

  const expected = workspace.items.map((item) => item.item_id);
  if (!Array.isArray(result.decisions)) {
    errors.push("decisions 必须是数组。");
  } else {
    const seen: unknown[] = [];
    result.decisions.forEach((decision, index) => {
      const p = `decisions[${index}]`;
      if (!isObject(decision)) {
        errors.push(`${p} 必须是对象。`);
        return;
      }
      rejectUnknown(decision, ["item_id", "disposition", "note", "proposed_text"], p, errors);
      seen.push(decision.item_id);
      if (typeof decision.item_id !== "string" || !expected.includes(decision.item_id)) errors.push(`${p} 指向不存在的审阅项。`);
      if (typeof decision.disposition !== "string" || !(DISPOSITIONS as readonly string[]).includes(decision.disposition)) {
        errors.push(`${p}.disposition 不受支持。`);
      }
      if (typeof decision.note !== "string") errors.push(`${p}.note 必须是字符串。`);
      if (!isNullableString(decision.proposed_text)) errors.push(`${p}.proposed_text 必须是字符串或 null。`);
    });
    if (new Set(seen).size !== seen.length || seen.length !== expected.length || expected.some((id) => !seen.includes(id))) {
      errors.push("decisions 必须恰好覆盖每个 Agent 审阅项一次。");
    }
  }

  const blocks: Record<string, ReviewBlock> = {};
  for (const block of workspace.document.blocks) blocks[block.id] = block;
  if (!Array.isArray(result.comments)) {
    errors.push("comments 必须是数组。");
  } else {
    const commentIds: string[] = [];
    result.comments.forEach((comment, index) => {
      const p = `comments[${index}]`;
      if (!isObject(comment)) {
        errors.push(`${p} 必须是对象。`);
        return;
      }
      rejectUnknown(comment, ["comment_id", "origin", "body", "anchor"], p, errors);
      if (!isId(comment.comment_id)) errors.push(`${p}.comment_id 无效。`);
      else commentIds.push(comment.comment_id);
      if (comment.origin !== "user") errors.push(`${p}.origin 必须为 "user"。`);
      if (!isNonEmpty(comment.body)) errors.push(`${p}.body 必须是非空字符串。`);
      validateAnchor(comment.anchor, `${p}.anchor`, blocks, workspace.document.blocks, workspace.snapshot_id, workspace.document, errors);
    });
    if (new Set(commentIds).size !== commentIds.length) errors.push("comments 存在重复 comment_id。");
  }

  if (errors.length > 0) throw new Error(errors.slice(0, 6).join("；"));
  return result as unknown as ReviewResultV2;
}

export function validateResultAgainstWorkspace(result: unknown, workspace: ReviewWorkspaceV2): ReviewResultV2 {
  const parsed = validateResult(result);
  if (JSON.stringify(parsed.workspace) !== JSON.stringify(workspace)) {
    throw new Error("审阅结果与当前冻结工作区不一致。");
  }
  return parsed;
}
