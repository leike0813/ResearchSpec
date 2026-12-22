'use strict';
var $ = function(id){ return document.getElementById(id); };
var DISPOSITION_LABEL = { pending: '待处理', include: '采用', exclude: '不采用', revise: '需调整', defer: '暂缓' };
var DISPOSITION_BADGE = { pending: 'badge-muted', include: 'badge-success', exclude: 'badge-danger', revise: 'badge-agent', defer: 'badge-warn' };
var KIND_LABEL = { heading: '标题', paragraph: '正文', 'table-cell': '表格单元格', footnote: '脚注', bibliography: '参考文献', code: '代码', 'raw-source': '原始 LaTeX', formula: '公式', image: '图片', citation: '文内引用' };
var FORMAT_LABEL = { markdown: 'Markdown', quarto: 'Quarto', latex: 'LaTeX', 'latex-project': 'LaTeX 项目', plain: '纯文本', qmd: 'Quarto', html: 'HTML', docx: 'Word', pdf: 'PDF' };
var WHOLE_KINDS = ['formula', 'image', 'citation'];
var MARK_ELEMENT = { strong: 'strong', emphasis: 'em', code: 'code', subscript: 'sub', superscript: 'sup' };

// @browser-check:start
var ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
var HASH_RE = /^[a-f0-9]{64}$/;
var BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
var ISO_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})$/;
var ADAPTERS = ['annotation-intake', 'paper-humanizer', 'review-response'];
var FORMATS = ['markdown', 'quarto', 'latex', 'latex-project', 'plain', 'qmd', 'html', 'docx', 'pdf'];
var BLOCK_KINDS = ['heading', 'paragraph', 'table-cell', 'footnote', 'bibliography', 'code', 'raw-source', 'formula', 'image', 'citation'];
var MARKS = ['strong', 'emphasis', 'code', 'link', 'subscript', 'superscript'];
var MIMES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
var DISPOSITIONS = ['pending', 'include', 'exclude', 'revise', 'defer'];
var FORMAL_ACTIONS = ['none', 'gate', 'decision'];
var TARGET_KINDS = ['document', 'section', 'block', 'quote', 'locator'];
var WORKSPACE_KEYS = ['schema_version', 'workspace_id', 'snapshot_id', 'adapter', 'title', 'source', 'document', 'assets', 'items', 'workflow'];
var BLOCK_KEYS = ['id', 'kind', 'text', 'runs', 'level', 'source_path', 'resource_id', 'note', 'flow', 'table', 'display', 'mathml'];
var REQUIRED_BLOCK_KEYS = ['id', 'kind', 'text', 'level', 'source_path', 'resource_id', 'note'];

function isObject(value){ return typeof value === 'object' && value !== null && !Array.isArray(value); }
function isId(value){ return typeof value === 'string' && ID_RE.test(value); }
function isHash(value){ return typeof value === 'string' && HASH_RE.test(value); }
function isNonEmpty(value){ return typeof value === 'string' && value.trim().length > 0; }
function isNullableString(value){ return value === null || typeof value === 'string'; }
function isStringArray(value){ return Array.isArray(value) && value.every(function(item){ return typeof item === 'string'; }); }
function isRelativePath(value){ return typeof value === 'string' && value.length > 0 && value.charAt(0) !== '/' && value.split(/[\\/]/).indexOf('..') === -1; }
function rejectUnknown(value, allowed, path, errors){
  Object.keys(value).forEach(function(key){ if (allowed.indexOf(key) === -1) errors.push(path + '.' + key + ' 不是该契约允许的字段。'); });
}
function requireKeys(value, keys, path, errors){
  keys.forEach(function(key){ if (!(key in value)) errors.push(path + ' 缺少字段 ' + key + '。'); });
}

function validateTarget(target, path, errors){
  if (!isObject(target)) { errors.push(path + ' 必须是对象。'); return; }
  if (TARGET_KINDS.indexOf(target.kind) === -1) { errors.push(path + '.kind 不受支持。'); return; }
  if (target.kind === 'document') { rejectUnknown(target, ['kind'], path, errors); return; }
  if (target.kind === 'section') {
    rejectUnknown(target, ['kind', 'heading'], path, errors);
    if (!isNonEmpty(target.heading)) errors.push(path + '.heading 必须是非空字符串。');
    return;
  }
  if (target.kind === 'block') {
    rejectUnknown(target, ['kind', 'block_id', 'block_sha256'], path, errors);
    if (!isId(target.block_id)) errors.push(path + '.block_id 无效。');
    if (!isHash(target.block_sha256)) errors.push(path + '.block_sha256 必须是 64 位十六进制。');
    return;
  }
  if (target.kind === 'quote') {
    rejectUnknown(target, ['kind', 'block_id', 'block_sha256', 'exact_quote', 'prefix', 'suffix'], path, errors);
    if (!isId(target.block_id)) errors.push(path + '.block_id 无效。');
    if (!isHash(target.block_sha256)) errors.push(path + '.block_sha256 必须是 64 位十六进制。');
    if (typeof target.exact_quote !== 'string' || target.exact_quote.length === 0) errors.push(path + '.exact_quote 必须非空。');
    if (typeof target.prefix !== 'string' || typeof target.suffix !== 'string') errors.push(path + ' 上下文必须是字符串。');
    return;
  }
  rejectUnknown(target, ['kind', 'label'], path, errors);
  if (!isNonEmpty(target.label)) errors.push(path + '.label 必须是非空字符串。');
}

function normalizeWorkspace(value){
  var blocks = value.document.blocks.map(function(block){
    return block.runs === undefined ? Object.assign({}, block, { runs: [] }) : block;
  });
  return Object.assign({}, value, { document: Object.assign({}, value.document, { blocks: blocks }) });
}

function validateWorkspace(value){
  var errors = [];
  if (!isObject(value)) throw new Error('工作区必须是一个 JSON 对象。');
  rejectUnknown(value, WORKSPACE_KEYS, 'workspace', errors);
  requireKeys(value, WORKSPACE_KEYS, 'workspace', errors);
  if (value.schema_version !== '2') errors.push('schema_version 必须为 "2"。');
  if (!isId(value.workspace_id)) errors.push('workspace_id 无效。');
  if (!isId(value.snapshot_id)) errors.push('snapshot_id 无效。');
  if (ADAPTERS.indexOf(value.adapter) === -1) errors.push('adapter 不受支持。');
  if (!isNonEmpty(value.title)) errors.push('title 必须是非空字符串。');

  var sourcePaths = [];
  if (!isObject(value.source)) errors.push('source 必须是对象。');
  else {
    rejectUnknown(value.source, ['format', 'entry_path', 'files', 'capture_limitations'], 'source', errors);
    requireKeys(value.source, ['format', 'entry_path', 'files', 'capture_limitations'], 'source', errors);
    if (FORMATS.indexOf(value.source.format) === -1) errors.push('source.format 不受支持。');
    if (!isRelativePath(value.source.entry_path)) errors.push('source.entry_path 必须是相对路径。');
    if (!Array.isArray(value.source.files) || value.source.files.length === 0) errors.push('source.files 至少需要一个文件。');
    else {
      value.source.files.forEach(function(file, index){
        var path = 'source.files[' + index + ']';
        if (!isObject(file)) { errors.push(path + ' 必须是对象。'); return; }
        rejectUnknown(file, ['path', 'sha256'], path, errors);
        requireKeys(file, ['path', 'sha256'], path, errors);
        if (!isRelativePath(file.path)) errors.push(path + '.path 必须是相对路径。'); else sourcePaths.push(file.path);
        if (!isHash(file.sha256)) errors.push(path + '.sha256 必须是 64 位十六进制。');
      });
      if (new Set(sourcePaths).size !== sourcePaths.length) errors.push('source.files 存在重复路径。');
      if (sourcePaths.indexOf(value.source.entry_path) === -1) errors.push('source.entry_path 必须在 source.files 中。');
    }
    if (!isStringArray(value.source.capture_limitations)) errors.push('source.capture_limitations 必须是字符串数组。');
  }

  var blockRefs = [];
  if (!isObject(value.document) || !Array.isArray(value.document.blocks) || value.document.blocks.length === 0) errors.push('document.blocks 至少需要一个块。');
  else {
    rejectUnknown(value.document, ['blocks', 'item_locations', 'comparison', 'bilingual'], 'document', errors);
    value.document.blocks.forEach(function(block, index){
      var path = 'document.blocks[' + index + ']';
      if (!isObject(block)) { errors.push(path + ' 必须是对象。'); return; }
      rejectUnknown(block, BLOCK_KEYS, path, errors);
      requireKeys(block, REQUIRED_BLOCK_KEYS, path, errors);
      if (!isId(block.id)) errors.push(path + '.id 无效。');
      if (BLOCK_KINDS.indexOf(block.kind) === -1) errors.push(path + '.kind 不受支持。');
      if (typeof block.text !== 'string') errors.push(path + '.text 必须是字符串。');
      var validIndex = function(n){ return Number.isSafeInteger(n) && n >= 0; };
      if (block.flow !== undefined && !validIndex(block.flow)) errors.push(path + ' 段落标识无效');
      if (block.table !== undefined) {
        var t = block.table;
        if (!isObject(t) || ![t.id, t.row, t.column].every(validIndex) || typeof t.header !== 'boolean') errors.push(path + ' 表格坐标无效');
        else {
          rejectUnknown(t, ['id', 'row', 'column', 'header', 'rowspan', 'colspan'], path, errors);
          [t.rowspan, t.colspan].forEach(function(span){ if (span !== undefined && (!validIndex(span) || span < 1 || span > 1000)) errors.push(path + ' 表格跨度无效'); });
        }
      }
      if (block.display !== undefined && (block.kind !== 'formula' || typeof block.display !== 'boolean')) errors.push(path + ' 公式类型无效');
      if (block.mathml !== undefined && (block.kind !== 'formula' || typeof block.mathml !== 'string')) errors.push(path + ' 数学内容无效');
      var runs = block.runs === undefined ? [] : block.runs;
      if (!Array.isArray(runs)) errors.push(path + '.runs 必须是数组。');
      else {
        var joined = '';
        runs.forEach(function(run, runIndex){
          var runPath = path + '.runs[' + runIndex + ']';
          if (!isObject(run)) { errors.push(runPath + ' 必须是对象。'); return; }
          rejectUnknown(run, ['text', 'marks'], runPath, errors);
          requireKeys(run, ['text', 'marks'], runPath, errors);
          if (typeof run.text !== 'string') errors.push(runPath + '.text 必须是字符串。'); else joined += run.text;
          if (!Array.isArray(run.marks) || run.marks.some(function(mark){ return MARKS.indexOf(mark) === -1; })) errors.push(runPath + '.marks 包含不支持的标记。');
        });
        if (runs.length > 0 && joined !== block.text) errors.push(path + '.runs 拼接必须等于 text。');
      }
      if (block.level !== null && !(Number.isInteger(block.level) && block.level >= 1 && block.level <= 6)) errors.push(path + '.level 必须为 null 或 1 到 6。');
      if ((block.kind === 'heading') !== (block.level !== null)) errors.push(path + ' 只有标题块可以带 level。');
      if (block.source_path !== null && !isRelativePath(block.source_path)) errors.push(path + '.source_path 必须是相对路径或 null。');
      if (block.resource_id !== null && !isId(block.resource_id)) errors.push(path + '.resource_id 无效。');
      if (block.kind === 'image' && !block.resource_id) errors.push(path + ' 图片块必须带 resource_id。');
      if (!isNullableString(block.note)) errors.push(path + '.note 必须是字符串或 null。');
      blockRefs.push({ index: index, kind: block.kind, resource_id: block.resource_id === undefined ? null : block.resource_id, source_path: block.source_path });
    });
    var blockIds = value.document.blocks.map(function(block){ return isObject(block) ? block.id : undefined; });
    if (new Set(blockIds).size !== blockIds.length) errors.push('document.blocks 存在重复 ID。');
  }

  var assetIds = [];
  if (!Array.isArray(value.assets)) errors.push('assets 必须是数组。');
  else {
    value.assets.forEach(function(asset, index){
      var path = 'assets[' + index + ']';
      if (!isObject(asset)) { errors.push(path + ' 必须是对象。'); return; }
      rejectUnknown(asset, ['id', 'mime', 'base64', 'source_path'], path, errors);
      requireKeys(asset, ['id', 'mime', 'base64', 'source_path'], path, errors);
      if (!isId(asset.id)) errors.push(path + '.id 无效。'); else assetIds.push(asset.id);
      if (MIMES.indexOf(asset.mime) === -1) errors.push(path + '.mime 不受支持。');
      if (typeof asset.base64 !== 'string' || !BASE64_RE.test(asset.base64)) errors.push(path + '.base64 不是合法的 base64。');
      if (asset.source_path !== null && !isRelativePath(asset.source_path)) errors.push(path + '.source_path 必须是相对路径或 null。');
    });
    if (new Set(assetIds).size !== assetIds.length) errors.push('assets 存在重复 ID。');
  }

  var itemIds = [];
  if (!Array.isArray(value.items)) errors.push('items 必须是数组。');
  else {
    value.items.forEach(function(item, index){
      var path = 'items[' + index + ']';
      if (!isObject(item)) { errors.push(path + ' 必须是对象。'); return; }
      rejectUnknown(item, ['item_id', 'title', 'source_text', 'source_pointer', 'target', 'recommendation', 'initial_disposition', 'metadata'], path, errors);
      requireKeys(item, ['item_id', 'title', 'source_text', 'source_pointer', 'target', 'recommendation', 'initial_disposition', 'metadata'], path, errors);
      if (!isId(item.item_id)) errors.push(path + '.item_id 无效。'); else itemIds.push(item.item_id);
      if (!isNonEmpty(item.title)) errors.push(path + '.title 必须非空。');
      if (typeof item.source_text !== 'string' || item.source_text.length === 0) errors.push(path + '.source_text 必须非空。');
      if (typeof item.source_pointer !== 'string') errors.push(path + '.source_pointer 必须是字符串。');
      validateTarget(item.target, path + '.target', errors);
      if (!isObject(item.recommendation)) errors.push(path + '.recommendation 必须是对象。');
      else {
        rejectUnknown(item.recommendation, ['action', 'rationale', 'proposed_text', 'risk'], path + '.recommendation', errors);
        requireKeys(item.recommendation, ['action', 'rationale', 'proposed_text', 'risk'], path + '.recommendation', errors);
        if (!isNonEmpty(item.recommendation.action)) errors.push(path + '.recommendation.action 必须非空。');
        if (!isNonEmpty(item.recommendation.rationale)) errors.push(path + '.recommendation.rationale 必须非空。');
        if (!isNonEmpty(item.recommendation.risk)) errors.push(path + '.recommendation.risk 必须非空。');
        if (!isNullableString(item.recommendation.proposed_text)) errors.push(path + '.recommendation.proposed_text 必须是字符串或 null。');
      }
      if (DISPOSITIONS.indexOf(item.initial_disposition) === -1) errors.push(path + '.initial_disposition 不受支持。');
      if (!isObject(item.metadata)) errors.push(path + '.metadata 必须是对象。');
    });
    if (new Set(itemIds).size !== itemIds.length) errors.push('items 存在重复 item_id。');
  }

  if (!isObject(value.workflow)) errors.push('workflow 必须是对象。');
  else {
    rejectUnknown(value.workflow, ['selector', 'formal_action', 'mutation_authority', 'handoff_instruction'], 'workflow', errors);
    requireKeys(value.workflow, ['selector', 'formal_action', 'mutation_authority', 'handoff_instruction'], 'workflow', errors);
    if (!isNullableString(value.workflow.selector)) errors.push('workflow.selector 必须是字符串或 null。');
    if (FORMAL_ACTIONS.indexOf(value.workflow.formal_action) === -1) errors.push('workflow.formal_action 不受支持。');
    if (value.workflow.mutation_authority !== 'researchspec-cli-only') errors.push('workflow.mutation_authority 必须是 researchspec-cli-only。');
    if (!isNonEmpty(value.workflow.handoff_instruction)) errors.push('workflow.handoff_instruction 必须非空。');
  }

  var assetSet = new Set(assetIds);
  var pathSet = new Set(sourcePaths);
  blockRefs.forEach(function(ref){
    var path = 'document.blocks[' + ref.index + ']';
    if (ref.kind === 'image' && ref.resource_id && !assetSet.has(ref.resource_id)) errors.push(path + ' 引用的图片资源不存在。');
    if (ref.source_path && !pathSet.has(ref.source_path)) errors.push(path + '.source_path 不在冻结来源中。');
  });
  if (Array.isArray(value.assets)) value.assets.forEach(function(asset, index){
    if (isObject(asset) && asset.source_path && !pathSet.has(asset.source_path)) errors.push('assets[' + index + '].source_path 不在冻结来源中。');
  });
  var displayBlocks = value.document && Array.isArray(value.document.blocks) ? value.document.blocks : [];
  if (value.document && value.document.item_locations !== undefined) {
    if (!Array.isArray(value.document.item_locations)) errors.push('document.item_locations 必须是数组。');
    else {
      var locationIds = [];
      value.document.item_locations.forEach(function(location, index){
        var where = 'document.item_locations[' + index + ']';
        if (!isObject(location)) { errors.push(where + ' 必须是对象。'); return; }
        rejectUnknown(location, ['item_id', 'block_id', 'start', 'end'], where, errors);
        requireKeys(location, ['item_id', 'block_id', 'start', 'end'], where, errors);
        locationIds.push(location.item_id);
        var item = Array.isArray(value.items) ? value.items.find(function(entry){ return isObject(entry) && entry.item_id === location.item_id; }) : null;
        var block = displayBlocks.find(function(entry){ return isObject(entry) && entry.id === location.block_id; });
        if (!item || !block || typeof block.text !== 'string' || !Number.isInteger(location.start) || !Number.isInteger(location.end) || location.start < 0 || location.end < location.start || location.end > block.text.length) { errors.push(where + ' 无效。'); return; }
        if (isObject(item.target) && item.target.kind === 'quote' && block.text.slice(location.start, location.end) !== item.target.exact_quote) errors.push(where + ' 与原选文不一致。');
        if (isObject(item.target) && item.target.kind === 'section' && (block.kind !== 'heading' || block.text !== item.target.heading)) errors.push(where + ' 与章节不一致。');
      });
      if (new Set(locationIds).size !== locationIds.length) errors.push('document.item_locations 存在重复 item_id。');
    }
  }
  if (value.document && value.document.bilingual !== undefined) {
    var pair = value.document.bilingual;
    var language = function(tag){ return typeof tag === 'string' && /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/.test(tag); };
    if (!isObject(pair) || value.document.comparison !== undefined || !language(pair.source_language) || !language(pair.translation_language) ||
      pair.source_language.toLowerCase() === pair.translation_language.toLowerCase() || !pathSet.has(pair.translation_path) ||
      pair.translation_path === (value.source && value.source.entry_path) || !Array.isArray(pair.rows) || !pair.rows.length) {
      errors.push('双语审阅信息无效');
    } else {
      rejectUnknown(pair, ['source_language', 'translation_language', 'translation_path', 'rows'], 'document.bilingual', errors);
      var biIndex = 0;
      ['source', 'translation'].forEach(function(side){
        var file = side === 'source' ? value.source.entry_path : pair.translation_path;
        pair.rows.forEach(function(row){
          if (!isObject(row) || !isStringArray(row[side]) || !row[side].length) { errors.push('双语段落缺少对应内容'); return; }
          rejectUnknown(row, ['source', 'translation'], 'document.bilingual.rows', errors);
          row[side].forEach(function(id){
            var block = displayBlocks[biIndex++];
            if (!block || block.id !== id || block.source_path !== file) errors.push('双语段落顺序或来源无效');
          });
        });
      });
      if (biIndex !== displayBlocks.length) errors.push('双语审阅含未配对内容');
    }
  }
  if (value.document && value.document.comparison !== undefined) {
    var comparison = value.document.comparison;
    if (!isObject(comparison)) errors.push('document.comparison 必须是对象。');
    else {
      rejectUnknown(comparison, ['base_path', 'rows'], 'document.comparison', errors);
      requireKeys(comparison, ['base_path', 'rows'], 'document.comparison', errors);
      var entryPath = isObject(value.source) ? value.source.entry_path : null;
      if (value.adapter !== 'paper-humanizer' || !isRelativePath(comparison.base_path) || comparison.base_path === entryPath || !pathSet.has(comparison.base_path)) errors.push('document.comparison.base_path 无效。');
      if (!Array.isArray(comparison.rows) || comparison.rows.length === 0) errors.push('document.comparison.rows 不能为空。');
      else {
        var beforeIds = [], afterIds = [];
        comparison.rows.forEach(function(row, index){
          var where = 'document.comparison.rows[' + index + ']';
          if (!isObject(row)) { errors.push(where + ' 必须是对象。'); return; }
          rejectUnknown(row, ['before_block_id', 'after_block_id'], where, errors);
          requireKeys(row, ['before_block_id', 'after_block_id'], where, errors);
          beforeIds.push(row.before_block_id); afterIds.push(row.after_block_id);
          var base = displayBlocks[index], candidate = displayBlocks[index + comparison.rows.length];
          if (!isObject(base) || !isObject(candidate) || base.id !== row.before_block_id || candidate.id !== row.after_block_id || base.kind !== candidate.kind || base.level !== candidate.level || base.source_path !== comparison.base_path || candidate.source_path !== entryPath) errors.push(where + ' 配对无效。');
        });
        if (new Set(beforeIds.concat(afterIds)).size !== displayBlocks.length || beforeIds.length + afterIds.length !== displayBlocks.length) errors.push('document.comparison.rows 必须覆盖每个块一次。');
      }
    }
  }

  if (errors.length > 0) throw new Error(errors.slice(0, 6).join('；'));
  return normalizeWorkspace(value);
}

function quoteContext(text, start, end){
  return { start: start, end: end, exact_quote: text.slice(start, end), prefix: text.slice(Math.max(0, start - 24), start), suffix: text.slice(end, end + 24) };
}

function makeTextAnchor(block, start, end, snapshotId){
  var context = quoteContext(block.text, start, end);
  return { kind: 'text', snapshot_id: snapshotId, block_id: block.id, start: context.start, end: context.end, exact_quote: context.exact_quote, prefix: context.prefix, suffix: context.suffix };
}

function makeWholeAnchor(block, snapshotId){
  return { kind: 'whole', snapshot_id: snapshotId, block_id: block.id, exact_quote: block.text, prefix: '', suffix: '', resource_id: block.resource_id === undefined ? null : block.resource_id };
}

function buildResult(workspace, draft, exportedAt){
  var decisions = workspace.items.map(function(item){
    var decision = draft.decisions[item.item_id];
    return {
      item_id: item.item_id,
      disposition: decision && DISPOSITIONS.indexOf(decision.disposition) !== -1 ? decision.disposition : item.initial_disposition,
      note: decision && typeof decision.note === 'string' ? decision.note : '',
      proposed_text: decision && 'proposed_text' in decision ? decision.proposed_text : item.recommendation.proposed_text,
    };
  });
  return {
    schema_version: '2',
    workspace: workspace,
    snapshot_id: workspace.snapshot_id,
    export_revision: Number.isInteger(draft.export_revision) && draft.export_revision >= 1 ? draft.export_revision : 1,
    decisions: decisions,
    comments: draft.comments.map(function(comment){
      return { comment_id: comment.comment_id, origin: 'user', body: comment.body, anchor: comment.anchor };
    }),
    overall_note: typeof draft.overall_note === 'string' ? draft.overall_note : '',
    exported_at: exportedAt,
  };
}

function validateAnchor(anchor, path, blocks, snapshotId, errors){
  if (!isObject(anchor)) { errors.push(path + ' 必须是对象。'); return; }
  if (anchor.kind === 'image') {
    if (!imageMarks.valid(anchor, blocks[anchor.block_id], snapshotId)) errors.push(path + ' 图片标记或目标无效。');
    return;
  }
  if (anchor.kind === 'text') {
    rejectUnknown(anchor, ['kind', 'snapshot_id', 'block_id', 'start', 'end', 'exact_quote', 'prefix', 'suffix'], path, errors);
    if (!isNonEmpty(anchor.exact_quote)) errors.push(path + '.exact_quote 必须非空。');
    if (typeof anchor.prefix !== 'string' || typeof anchor.suffix !== 'string') errors.push(path + ' 上下文必须是字符串。');
  } else if (anchor.kind === 'whole') {
    rejectUnknown(anchor, ['kind', 'snapshot_id', 'block_id', 'exact_quote', 'prefix', 'suffix', 'resource_id'], path, errors);
    if (typeof anchor.exact_quote !== 'string') errors.push(path + '.exact_quote 必须是字符串。');
    if (typeof anchor.prefix !== 'string' || typeof anchor.suffix !== 'string') errors.push(path + ' 上下文必须是字符串。');
  } else {
    errors.push(path + '.kind 不受支持。');
    return;
  }
  if (anchor.snapshot_id !== snapshotId) errors.push(path + ' 指向的冻结快照已不匹配。');
  var block = blocks[anchor.block_id];
  if (!block) { errors.push(path + ' 指向不存在的块。'); return; }
  if (anchor.kind === 'text') {
    if (!Number.isInteger(anchor.start) || anchor.start < 0) errors.push(path + '.start 无效。');
    if (!Number.isInteger(anchor.end) || anchor.end < 1) errors.push(path + '.end 无效。');
    if (Number.isInteger(anchor.start) && Number.isInteger(anchor.end)) {
      if (anchor.end <= anchor.start) errors.push(path + ' 选区为空。');
      else if (block.text.slice(anchor.start, anchor.end) !== anchor.exact_quote) errors.push(path + ' 选文与块文本不一致。');
    }
  } else {
    if (anchor.exact_quote !== block.text) errors.push(path + ' 整体批注文本必须等于块文本。');
    var anchorResource = anchor.resource_id === undefined ? null : anchor.resource_id;
    var blockResource = block.resource_id === undefined ? null : block.resource_id;
    if (anchorResource !== blockResource) errors.push(path + ' 资源标识必须与块一致。');
  }
}

function validateResult(result){
  var errors = [];
  if (!isObject(result)) throw new Error('审阅结果必须是对象。');
  rejectUnknown(result, ['schema_version', 'workspace', 'snapshot_id', 'export_revision', 'decisions', 'comments', 'overall_note', 'exported_at'], 'result', errors);
  requireKeys(result, ['schema_version', 'workspace', 'snapshot_id', 'export_revision', 'decisions', 'comments', 'overall_note', 'exported_at'], 'result', errors);
  if (result.schema_version !== '2') errors.push('result.schema_version 必须为 "2"。');
  if (!Number.isInteger(result.export_revision) || result.export_revision < 1) errors.push('export_revision 必须是不小于 1 的整数。');
  if (typeof result.exported_at !== 'string' || !ISO_RE.test(result.exported_at)) errors.push('exported_at 必须是带时区的 ISO 时间。');
  if (typeof result.overall_note !== 'string') errors.push('overall_note 必须是字符串。');
  if (errors.length > 0) throw new Error(errors.join('；'));
  var workspace = validateWorkspace(result.workspace);
  if (result.snapshot_id !== workspace.snapshot_id) errors.push('snapshot_id 必须与工作区一致。');

  var expected = workspace.items.map(function(item){ return item.item_id; });
  if (!Array.isArray(result.decisions)) errors.push('decisions 必须是数组。');
  else {
    var seen = [];
    result.decisions.forEach(function(decision, index){
      var path = 'decisions[' + index + ']';
      if (!isObject(decision)) { errors.push(path + ' 必须是对象。'); return; }
      rejectUnknown(decision, ['item_id', 'disposition', 'note', 'proposed_text'], path, errors);
      seen.push(decision.item_id);
      if (expected.indexOf(decision.item_id) === -1) errors.push(path + ' 指向不存在的审阅项。');
      if (DISPOSITIONS.indexOf(decision.disposition) === -1) errors.push(path + '.disposition 不受支持。');
      if (typeof decision.note !== 'string') errors.push(path + '.note 必须是字符串。');
      if (!isNullableString(decision.proposed_text)) errors.push(path + '.proposed_text 必须是字符串或 null。');
    });
    if (new Set(seen).size !== seen.length || seen.length !== expected.length || expected.some(function(id){ return seen.indexOf(id) === -1; })) errors.push('decisions 必须恰好覆盖每个 Agent 审阅项一次。');
  }

  var blocks = {};
  workspace.document.blocks.forEach(function(block){ blocks[block.id] = block; });
  if (!Array.isArray(result.comments)) errors.push('comments 必须是数组。');
  else {
    var commentIds = [];
    result.comments.forEach(function(comment, index){
      var path = 'comments[' + index + ']';
      if (!isObject(comment)) { errors.push(path + ' 必须是对象。'); return; }
      rejectUnknown(comment, ['comment_id', 'origin', 'body', 'anchor'], path, errors);
      if (!isId(comment.comment_id)) errors.push(path + '.comment_id 无效。'); else commentIds.push(comment.comment_id);
      if (comment.origin !== 'user') errors.push(path + '.origin 必须为 "user"。');
      if (!isNonEmpty(comment.body)) errors.push(path + '.body 必须是非空字符串。');
      validateAnchor(comment.anchor, path + '.anchor', blocks, workspace.snapshot_id, errors);
    });
    if (new Set(commentIds).size !== commentIds.length) errors.push('comments 存在重复 comment_id。');
  }

  if (errors.length > 0) throw new Error(errors.slice(0, 6).join('；'));
  return result;
}

function validateResultAgainstWorkspace(result, workspace){
  var parsed = validateResult(result);
  if (JSON.stringify(parsed.workspace) !== JSON.stringify(workspace)) throw new Error('审阅结果与当前冻结工作区不一致。');
  return parsed;
}

var BACKSLASH = String.fromCharCode(92);
var TEX_OPS = '=+-*/()[].,;:<>|!?%&@#~';
var MATH_COMMANDS = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', cdot: '⋅', times: '×', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', propto: '∝', to: '→', rightarrow: '→', leftarrow: '←', sum: '∑', prod: '∏', int: '∫', infty: '∞', partial: '∂', nabla: '∇', in: '∈', notin: '∉', forall: '∀', exists: '∃', emptyset: '∅', langle: '⟨', rangle: '⟩' };
function isSpaceChar(ch){ return ch !== '' && ch.charCodeAt(0) <= 32; }

function parseTex(source){
  var text = String(source);
  var index = 0;
  function peek(){ return index < text.length ? text.charAt(index) : ''; }
  function skipSpace(){ while (isSpaceChar(peek())) index += 1; }
  function readGroup(){
    skipSpace();
    if (peek() !== '{') return [readAtom()];
    index += 1;
    var inner = sequence(true);
    if (peek() === '}') index += 1;
    return inner;
  }
  function readAtom(){
    skipSpace();
    var ch = peek();
    if (ch === '') return { type: 'mrow', children: [] };
    if (ch === '{') { index += 1; var group = sequence(true); if (peek() === '}') index += 1; return { type: 'mrow', children: group }; }
    if (ch === BACKSLASH) return commandAtom();
    var digits = /^[0-9]+(?:[.][0-9]+)?/.exec(text.slice(index));
    if (digits) { index += digits[0].length; return { type: 'mn', text: digits[0] }; }
    if (/^[A-Za-z]/.test(ch) || (/^[0-9]/.test(ch) === false && TEX_OPS.indexOf(ch) === -1)) { index += 1; return { type: 'mi', text: ch }; }
    index += 1;
    return { type: 'mo', text: ch };
  }
  function commandAtom(){
    var match = /^[A-Za-z]+/.exec(text.slice(index + 1));
    if (!match) { var symbol = text.charAt(index + 1); index += 2; return { type: 'mo', text: symbol }; }
    var name = match[0];
    index += 1 + name.length;
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') return { type: 'mfrac', num: readGroup(), den: readGroup() };
    if (name === 'sqrt') return { type: 'msqrt', body: readGroup() };
    if (name === 'left' || name === 'right' || name === 'displaystyle' || name === 'textstyle' || name === 'limits') return { type: 'mrow', children: [] };
    if (Object.prototype.hasOwnProperty.call(MATH_COMMANDS, name)) return { type: 'mo', text: MATH_COMMANDS[name] };
    return { type: 'mtext', text: BACKSLASH + name };
  }
  function attachScript(atoms, marker){
    var base = atoms.pop() || { type: 'mrow', children: [] };
    var script = [readAtom()];
    var last = atoms[atoms.length - 1];
    if (last && last.base === base && ((marker === '^' && last.type === 'msub') || (marker === '_' && last.type === 'msup'))) {
      atoms[atoms.length - 1] = { type: 'msubsup', base: base, sub: marker === '_' ? script : last.sub, sup: marker === '^' ? script : last.sup };
      return;
    }
    atoms.push(marker === '^' ? { type: 'msup', base: base, sup: script } : { type: 'msub', base: base, sub: script });
  }
  function sequence(stopAtBrace){
    var atoms = [];
    while (index < text.length) {
      var ch = text.charAt(index);
      if (stopAtBrace && ch === '}') break;
      if (ch === BACKSLASH) { atoms.push(commandAtom()); continue; }
      if (ch === '{') { index += 1; var inner = sequence(true); if (peek() === '}') index += 1; atoms.push({ type: 'mrow', children: inner }); continue; }
      if (ch === '}') { index += 1; continue; }
      if (ch === '^' || ch === '_') { index += 1; attachScript(atoms, ch); continue; }
      if (isSpaceChar(ch)) { index += 1; continue; }
      var digits = /^[0-9]+(?:[.][0-9]+)?/.exec(text.slice(index));
      if (digits) { index += digits[0].length; atoms.push({ type: 'mn', text: digits[0] }); continue; }
      if (TEX_OPS.indexOf(ch) !== -1) { index += 1; atoms.push({ type: 'mo', text: ch }); continue; }
      var run = '';
      while (index < text.length) {
        var next = text.charAt(index);
        if (next === BACKSLASH || next === '{' || next === '}' || next === '^' || next === '_' || isSpaceChar(next) || TEX_OPS.indexOf(next) !== -1) break;
        run += next;
        index += 1;
      }
      atoms.push({ type: /^[0-9]/.test(run) ? 'mn' : 'mi', text: run });
    }
    return atoms;
  }
  return { type: 'mrow', children: sequence(false) };
}
// @browser-check:end

var STATE = null;
var diffRanges = {};
var activeId = null;
var pending = null;
var forcedId = null;
var collapsedGroups = {};
var expandedEvidence = {};
var toastTimer = null;
var saveTimer = null;
var editorSaveTimer = null;
var EDITOR_SAVE_DELAY = 150;
var DRAFT_SAVE_DELAY = 5000;
var draftDirty = false;
var lastSavedAt = null;
var restoredEditor = null;
var rangeDrag = null;
var reselectingRange = false;
var sessionBridge = window.researchspecReviewSession || null;
var submitting = false;
var retryResult = null;
var lastSubmittedPath = '';
var searchHitBlocks = [];
var searchHitIndex = 0;

function setText(node, value){ if (node) node.textContent = value === undefined || value === null ? '' : String(value); }
function el(tag, className, textValue){ var node = document.createElement(tag); if (className) node.className = className; if (textValue !== undefined) node.textContent = textValue; return node; }
function button(label, run, className){ var node = el('button', className || '', label); node.type = 'button'; node.addEventListener('click', run); return node; }
function all(sel, root){ return Array.from((root || document).querySelectorAll(sel)); }
function click(id, fn){ var node = $(id); if (node) node.addEventListener('click', fn); }

function notify(message, opts){
  var box = $('toast');
  box.replaceChildren(el('span', '', message));
  if (opts && opts.undo) {
    var undoBtn = button('撤销', function(){
      box.hidden = true;
      opts.undo();
    }, 'toast-undo');
    box.append(undoBtn);
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ box.hidden = true; }, opts && opts.undo ? 5200 : 3400);
}

// Hydrate static chrome icons and theme switcher before first render
$('brandSlot').prepend(rsBrandMark());
$('frozen-pill').prepend(rsIcon('lock', 12));
$('import-ico').append(rsIcon('upload', 14));
$('details').append(rsIcon('info', 15));
$('undo').append(rsIcon('undo', 15));
$('redo').append(rsIcon('redo', 15));
$('openL').append(rsIcon('leftPane', 15));
$('openR').append(rsIcon('rightPane', 15));
$('download').prepend(rsIcon('download', 14));
$('export').prepend(rsIcon('send', 14));
$('banner-icon').append(rsIcon('alert', 15));
$('submit-banner-icon').append(rsIcon('checkCircle', 15));
$('copy-path-btn').prepend(rsIcon('copy', 12));
$('close-submit-banner').append(rsIcon('x', 14));
$('welcome-icon').append(rsIcon('book', 22));
$('fold').append(rsIcon('fold', 14));
$('closeL').append(rsIcon('x', 14));
$('doc-search-ico').append(rsIcon('search', 14));
$('query-clear').append(rsIcon('x', 13));
$('hit-prev').append(rsIcon('chevUp', 13));
$('hit-next').append(rsIcon('chevDown', 13));
$('read').prepend(rsIcon('book', 13));
$('compare').prepend(rsIcon('split', 13));
$('minus').append(rsIcon('minus', 14));
$('plus').append(rsIcon('plus', 14));
$('focus').prepend(rsIcon('focus', 14));
$('prev').append(rsIcon('chevUp', 14));
$('next').append(rsIcon('chevDown', 14));
$('back').prepend(rsIcon('returnPos', 13));
$('btn-overall').prepend(rsIcon('note', 13));
$('closeR').append(rsIcon('x', 14));
$('ann-search-ico').append(rsIcon('search', 14));
$('search-clear').append(rsIcon('x', 13));
$('mnav-toc-ico').append(rsIcon('toc', 17));
$('mnav-doc-ico').append(rsIcon('book', 17));
$('mnav-ann-ico').append(rsIcon('message', 17));
$('closeInfo').append(rsIcon('x', 15));
$('composer-x').append(rsIcon('x', 14));
$('closeModal').append(rsIcon('x', 15));
$('selection-action').prepend(rsIcon('edit', 13));

var themeController = rsInitThemeSwitcher($('themeMount'));

function comparisonDiffs(workspace){
  var comparison = workspace.document.comparison;
  var result = {};
  if (!comparison) return result;
  var blocks = new Map(workspace.document.blocks.map(function(block){ return [block.id, block]; }));
  function tokens(text){
    if (Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text), function(part){ return { text: part.segment, start: part.index, end: part.index + part.segment.length }; });
    var offset = 0;
    return Array.from(text, function(char){ var start = offset; offset += char.length; return { text: char, start: start, end: offset }; });
  }
  comparison.rows.forEach(function(row){
    var before = blocks.get(row.before_block_id), after = blocks.get(row.after_block_id);
    if (before.text === after.text) return;
    var left = tokens(before.text), right = tokens(after.text);
    if (left.length > 220 || right.length > 220) {
      result[before.id] = [{ start: 0, end: before.text.length }];
      result[after.id] = [{ start: 0, end: after.text.length }];
      return;
    }
    var dp = Array.from({ length: left.length + 1 }, function(){ return new Uint16Array(right.length + 1); });
    for (var i = left.length - 1; i >= 0; i--) for (var j = right.length - 1; j >= 0; j--) dp[i][j] = left[i].text === right[j].text ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var matches = [], a = 0, b = 0;
    while (a < left.length && b < right.length) {
      if (left[a].text === right[b].text) { matches.push([a, b]); a++; b++; }
      else if (dp[a + 1][b] >= dp[a][b + 1]) a++;
      else b++;
    }
    function changed(parts, side){
      var ranges = [], previous = -1;
      matches.concat([[left.length, right.length]]).forEach(function(match){
        var next = match[side];
        if (next > previous + 1) ranges.push({ start: parts[previous + 1].start, end: parts[next - 1].end });
        previous = next;
      });
      return ranges;
    }
    result[before.id] = changed(left, 0);
    result[after.id] = changed(right, 1);
  });
  return result;
}

var narrow = matchMedia('(max-width:768px)');
var leftOpen = true;
var rightOpen = true;

function syncMobileNav(){
  var isNarrow = narrow.matches;
  $('mobile-nav').hidden = !STATE || !isNarrow;
  if (!isNarrow) {
    $('mask').hidden = true;
    return;
  }
  $('mnav-toc').setAttribute('aria-current', String(leftOpen));
  $('mnav-ann').setAttribute('aria-current', String(rightOpen));
  $('mnav-doc').setAttribute('aria-current', String(!leftOpen && !rightOpen));
}

function panes(l, r){
  leftOpen = !!l;
  rightOpen = !!r;
  var ws = $('layout');
  if (narrow.matches) {
    $('left').hidden = !leftOpen;
    $('right').hidden = !rightOpen;
    $('mask').hidden = !leftOpen && !rightOpen;
    ws.classList.remove('left-hidden', 'right-hidden');
  } else {
    $('left').hidden = false;
    $('right').hidden = false;
    $('mask').hidden = true;
    ws.classList.toggle('left-hidden', !leftOpen);
    ws.classList.toggle('right-hidden', !rightOpen);
  }
  $('openL').classList.toggle('on', leftOpen);
  $('openR').classList.toggle('on', rightOpen);
  var focused = !leftOpen && !narrow.matches;
  $('focus').setAttribute('aria-pressed', String(focused));
  $('focus').lastElementChild.textContent = focused ? '退出专注' : '专注模式';
  syncMobileNav();
}

function togglePane(side){
  if (side === 'left') panes(!leftOpen, narrow.matches ? false : rightOpen);
  else panes(narrow.matches ? false : leftOpen, !rightOpen);
}

[['L', 'left'], ['R', 'right']].forEach(function(pair){
  var k = pair[0], side = pair[1];
  click('open' + k, function(){ togglePane(side); });
  click('close' + k, function(){ togglePane(side); });
  var grip = $(side).querySelector('.grip');
  grip.addEventListener('pointerdown', function(event){
    grip.setPointerCapture(event.pointerId);
    grip.onpointermove = function(ev){
      var w = k === 'L' ? Math.max(180, Math.min(window.innerWidth * 0.28, ev.clientX)) : Math.max(290, Math.min(window.innerWidth * 0.38, window.innerWidth - ev.clientX));
      document.documentElement.style.setProperty('--' + side + '-w', w + 'px');
    };
    grip.onlostpointercapture = function(){ grip.onpointermove = null; };
  });
});

function adapt(){
  panes(!narrow.matches, !narrow.matches);
}
adapt();
narrow.addEventListener('change', adapt);
click('mask', function(){ panes(false, false); });
click('mnav-toc', function(){ panes(!leftOpen, false); });
click('mnav-doc', function(){ panes(false, false); });
click('mnav-ann', function(){ panes(false, !rightOpen); });
click('focus', function(){ panes(!leftOpen, rightOpen); });

var sc = $('paper-scroll'), paper = $('paper'), modal = $('modal'), composer = $('composer');
var size = 100;
function zoom(n){
  size = Math.max(80, Math.min(140, n));
  setText($('zoom'), size + '%');
  $('minus').disabled = size <= 80;
  $('plus').disabled = size >= 140;
  document.documentElement.style.setProperty('--paper-zoom', String(size / 100));
  updateCurrentSection();
}
click('minus', function(){ zoom(size - 10); });
click('plus', function(){ zoom(size + 10); });
click('zoom', function(){ zoom(100); });

var blockMap = new Map(), assets = new Map(), wraps = new Map(), sections = new Map(), positions = new Map(), locations = new Map();
var stops = [], undos = [], redos = [];
var listed = [], decorated = new Map(), folded = false, anchorDraft = null, headingNodes = [];

click('pick', function(){ $('file').click(); });
click('details', function(){ $('info').showModal(); });
click('closeModal', function(){ modal.close(); });
click('fold', function(){ folded = !folded; renderOutline(); });
click('banner-download', function(){ downloadResult(); });
click('close-submit-banner', function(){ $('submit-banner').hidden = true; });
click('copy-path-btn', function(){
  if (!lastSubmittedPath) return;
  rsCopyText(lastSubmittedPath, function(ok){
    notify(ok ? '已复制结果路径。' : '无法访问剪贴板，请直接选中路径复制。');
  });
});
click('btn-overall', function(){
  var box = $('overall-box');
  box.hidden = !box.hidden;
  $('btn-overall').setAttribute('aria-expanded', String(!box.hidden));
  if (!box.hidden) $('overall').focus();
});

$('query').addEventListener('input', function(){
  $('query-clear').hidden = !$('query').value;
  searchHitIndex = 0;
  renderOutline();
  updateMarks();
});
click('query-clear', function(){
  $('query').value = '';
  $('query-clear').hidden = true;
  searchHitIndex = 0;
  renderOutline();
  updateMarks();
});
click('hit-prev', function(){ stepSearchHit(-1); });
click('hit-next', function(){ stepSearchHit(1); });

function stepSearchHit(delta){
  if (!searchHitBlocks.length) return;
  searchHitIndex = (searchHitIndex + delta + searchHitBlocks.length) % searchHitBlocks.length;
  updateSearchMatchBar();
  jump(searchHitBlocks[searchHitIndex], false);
  updateMarks();
}

function updateSearchMatchBar(){
  var q = $('query').value.trim();
  $('search-match-bar').hidden = !q;
  if (!q) return;
  setText($('search-match-text'), searchHitBlocks.length ? '匹配 ' + (searchHitIndex + 1) + ' / ' + searchHitBlocks.length : '未找到匹配正文');
  $('hit-prev').disabled = $('hit-next').disabled = searchHitBlocks.length === 0;
}

click('read', function(){ setComparison(false); });
click('compare', function(){ setComparison(true); });
function setComparison(show){
  paper.classList.toggle('reading', !show);
  $('compare').classList.toggle('on', show);
  $('compare').setAttribute('aria-pressed', String(show));
  $('read').classList.toggle('on', !show);
  $('read').setAttribute('aria-pressed', String(!show));
  var hasPair = !!(STATE && (STATE.workspace.document.comparison || STATE.workspace.document.bilingual));
  $('layout').classList.toggle('compare-mode', hasPair && show);
  updateCurrentSection();
}

function updateBackButton(){
  var hasStops = stops.length > 0;
  $('back').disabled = !hasStops;
  $('back').hidden = !hasStops;
  $('back-sep').hidden = !hasStops;
}
click('back', function(){
  sc.scrollTo({ top: stops.pop() || 0, behavior: 'smooth' });
  updateBackButton();
});
click('prev', function(){ step(-1); });
click('next', function(){ step(1); });
function step(direction){
  if (!listed.length) return;
  var index = listed.findIndex(function(item){ return item.id === activeId; });
  var next = index < 0 ? (direction > 0 ? 0 : listed.length - 1) : (index + direction + listed.length) % listed.length;
  activate(listed[next].id, false);
}

all('[data-tab]').forEach(function(tabBtn){
  tabBtn.addEventListener('click', function(){
    var tab = tabBtn.dataset.tab;
    $('origin-filter').value = tab === 'mine' ? 'user' : tab === 'agent' ? 'agent' : 'all';
    $('disposition-filter').value = tab === 'pending' ? 'pending' : 'all';
    forcedId = null;
    renderCards();
  });
});

function snapshot(){ return { comments: STATE.comments, decisions: STATE.decisions, activeId: activeId }; }
function remember(){
  undos.push(structuredClone(snapshot()));
  if (undos.length > 40) undos.shift();
  redos.length = 0;
  historyButtons();
}
function historyButtons(){
  $('undo').disabled = !undos.length;
  $('redo').disabled = !redos.length;
}
historyButtons();
function restore(from, to){
  if (!from.length) return;
  to.push(snapshot());
  var prior = from.pop();
  STATE.comments = prior.comments;
  STATE.decisions = prior.decisions;
  activeId = prior.activeId;
  forcedId = activeId;
  save();
  renderAll(false);
  historyButtons();
}
click('undo', function(){ restore(undos, redos); });
click('redo', function(){ restore(redos, undos); });

function storageKey(){ return STATE ? 'researchspec-review-v2:' + STATE.workspace.workspace_id + ':' + STATE.workspace.snapshot_id : ''; }
var STORAGE_BANNER_TEXT = '当前浏览器存储不可用，草稿仅暂存于内存，刷新页面后不会持久保存；仍可直接提交或下载备用结果。';
var storageAvailable = true;
function storageGet(key){ try { return { ok: true, value: localStorage.getItem(key) }; } catch (_) { return { ok: false, value: null }; } }
function storageSet(key, value){ try { localStorage.setItem(key, value); return true; } catch (_) { return false; } }
function storageRemove(key){ try { localStorage.removeItem(key); } catch (_) { } }

function savedTimeLabel(){
  if (!lastSavedAt) return '';
  var saved = new Date(lastSavedAt);
  if (Number.isNaN(saved.getTime())) return '';
  return ' · 最近保存 ' + saved.toLocaleTimeString('zh-CN', { hour12: false });
}

function updateDraftIndicator(storageOk){
  var ind = $('draft-indicator');
  ind.hidden = !STATE;
  if (!STATE) return;
  ind.classList.toggle('is-warn', storageOk === false);
  var savedLabel = savedTimeLabel();
  if (draftDirty) {
    setText($('save-status'), storageOk === false ? '仅内存暂存 · 未保存' : '正在保存' + savedLabel);
  } else if (storageOk === false) {
    setText($('save-status'), '仅内存暂存');
  } else if (STATE.export_revision > 0) {
    setText($('save-status'), '已提交 #' + STATE.export_revision + ' · 草稿可继续编辑' + savedLabel);
  } else {
    setText($('save-status'), '草稿已存本机浏览器' + savedLabel);
  }
}

function save(){
  if (!STATE) return;
  retryResult = null;
  if (!draftDirty) {
    draftDirty = true;
    updateDraftIndicator(storageAvailable);
  }
  clearTimeout(editorSaveTimer);
  editorSaveTimer = setTimeout(persistDraft, EDITOR_SAVE_DELAY);
  if (saveTimer === null) saveTimer = setTimeout(persistDraft, DRAFT_SAVE_DELAY);
}
function updateStorageBanner(ok){
  storageAvailable = !!ok;
  updateDraftIndicator(ok);
  $('banner').hidden = ok;
  if (!ok) setText($('banner-text'), STORAGE_BANNER_TEXT);
}
function editorPayload(){
  if (!anchorDraft || !composer.open) return null;
  return {
    anchor: structuredClone(anchorDraft.anchor),
    comment_id: anchorDraft.comment ? anchorDraft.comment.comment_id : null,
    body: $('body').value,
  };
}
function persistDraft(){
  if (!STATE) return false;
  clearTimeout(editorSaveTimer);
  editorSaveTimer = null;
  clearTimeout(saveTimer);
  saveTimer = null;
  var savedAt = new Date().toISOString();
  var payload;
  try {
    payload = JSON.stringify({
      workspace_id: STATE.workspace.workspace_id,
      snapshot_id: STATE.workspace.snapshot_id,
      export_revision: STATE.export_revision,
      overall_note: STATE.overall_note,
      decisions: STATE.decisions,
      comments: STATE.comments,
      editor: editorPayload(),
      saved_at: savedAt,
    });
  } catch (_) {
    draftDirty = true;
    updateStorageBanner(false);
    return false;
  }
  var saved = storageSet(storageKey(), payload);
  draftDirty = !saved;
  if (saved) lastSavedAt = savedAt;
  updateStorageBanner(saved);
  return saved;
}
window.addEventListener('pagehide', function(){ if (STATE) persistDraft(); });
document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden' && STATE) persistDraft(); });

function isUsableComment(comment){
  if (!isObject(comment) || !isId(comment.comment_id) || comment.origin !== 'user' || typeof comment.body !== 'string') return false;
  if (!isObject(comment.anchor) || !isId(comment.anchor.block_id) || typeof comment.anchor.exact_quote !== 'string') return false;
  if (comment.anchor.kind === 'image') return isDraftAnchorUsable(comment.anchor);
  if (comment.anchor.kind === 'whole') return true;
  return comment.anchor.kind === 'text' && isNonEmpty(comment.anchor.exact_quote);
}

function isDraftAnchorUsable(anchor){
  if (!isObject(anchor) || !STATE || anchor.snapshot_id !== STATE.workspace.snapshot_id) return false;
  var block = blockById(anchor.block_id);
  if (!block) return false;
  if (anchor.kind === 'image') return imageMarks.valid(anchor, block, STATE.workspace.snapshot_id);
  if (anchor.kind === 'whole') return anchor.exact_quote === block.text;
  return anchor.kind === 'text' && Number.isInteger(anchor.start) && Number.isInteger(anchor.end) &&
    anchor.start >= 0 && anchor.end > anchor.start && anchor.end <= block.text.length &&
    block.text.slice(anchor.start, anchor.end) === anchor.exact_quote && isNonEmpty(anchor.exact_quote);
}

function loadDraft(){
  STATE.comments = [];
  STATE.decisions = {};
  STATE.overall_note = '';
  STATE.export_revision = 0;
  restoredEditor = null;
  lastSavedAt = null;
  draftDirty = false;
  STATE.workspace.items.forEach(function(item){
    STATE.decisions[item.item_id] = { disposition: item.initial_disposition, note: '', proposed_text: item.recommendation.proposed_text };
  });
  var stored = storageGet(storageKey());
  if (!stored.ok) { updateStorageBanner(false); return; }
  var saved;
  try { saved = JSON.parse(stored.value || 'null'); } catch (_) { saved = null; }
  if (!saved || saved.workspace_id !== STATE.workspace.workspace_id || saved.snapshot_id !== STATE.workspace.snapshot_id) {
    updateDraftIndicator(true);
    return;
  }
  if (typeof saved.saved_at === 'string') lastSavedAt = saved.saved_at;
  STATE.overall_note = typeof saved.overall_note === 'string' ? saved.overall_note : '';
  STATE.export_revision = Number.isInteger(saved.export_revision) && saved.export_revision >= 0 ? saved.export_revision : 0;
  if (Array.isArray(saved.comments)) STATE.comments = saved.comments.filter(isUsableComment);
  if (isObject(saved.decisions)) Object.keys(saved.decisions).forEach(function(id){
    var decision = saved.decisions[id];
    if (STATE.decisions[id] && isObject(decision) && DISPOSITIONS.indexOf(decision.disposition) !== -1) {
      STATE.decisions[id] = { disposition: decision.disposition, note: typeof decision.note === 'string' ? decision.note : '', proposed_text: 'proposed_text' in decision ? decision.proposed_text : STATE.decisions[id].proposed_text };
    }
  });
  if (isObject(saved.editor) && typeof saved.editor.body === 'string' && isDraftAnchorUsable(saved.editor.anchor)) {
    var editorComment = saved.editor.comment_id === null ? null : STATE.comments.find(function(comment){ return comment.comment_id === saved.editor.comment_id; });
    if (saved.editor.comment_id === null || editorComment) {
      restoredEditor = { anchor: saved.editor.anchor, comment: editorComment, body: saved.editor.body };
    }
  }
  updateDraftIndicator(true);
}

function importWorkspace(raw){
  if (isObject(raw) && raw.schema_version === '1') { $('legacy-dialog').showModal(); return; }
  if (isObject(raw) && raw.schema_version === '2' && isObject(raw.workspace)) { notify('这是导出的审阅结果，不是工作区。请导入 Agent 生成的 review-workspace.v2 工作区文件。'); return; }
  var workspace;
  try { workspace = validateWorkspace(raw); }
  catch (error) { notify('工作区校验未通过：' + error.message); return; }
  clearTimeout(saveTimer);
  saveTimer = null;
  if (STATE) persistDraft();
  if (composer.open) closeComposer(false, false);
  clearPending();
  stops.length = undos.length = redos.length = 0;
  updateBackButton();
  historyButtons();
  retryResult = null;
  lastSubmittedPath = '';
  $('submit-banner').hidden = true;
  decorated.clear();
  $('query').value = '';
  $('query-clear').hidden = true;
  $('search-match-bar').hidden = true;
  $('banner').hidden = true;
  STATE = { workspace: workspace, comments: [], decisions: {}, overall_note: '', export_revision: 0 };
  blockMap.clear(); assets.clear(); positions.clear(); sections.clear(); locations.clear();
  var heading = null;
  workspace.document.blocks.forEach(function(block, index){
    blockMap.set(block.id, block);
    positions.set(block.id, index);
    if (block.kind === 'heading' && block.level <= 4) heading = block.id;
    sections.set(block.id, heading);
  });
  workspace.assets.forEach(function(asset){ assets.set(asset.id, asset); });
  (workspace.document.item_locations || []).forEach(function(loc){ locations.set(loc.item_id, loc); });
  if (workspace.document.comparison) {
    workspace.document.comparison.rows.forEach(function(row, i){
      positions.set(row.before_block_id, i * 2);
      positions.set(row.after_block_id, i * 2 + 1);
      sections.set(row.before_block_id, sections.get(row.after_block_id));
    });
  }
  var position = 0;
  if (workspace.document.bilingual) {
    workspace.document.bilingual.rows.forEach(function(row){
      row.source.concat(row.translation).forEach(function(id){
        positions.set(id, position++);
        sections.set(id, sections.get(row.source[0]));
      });
    });
  }
  diffRanges = comparisonDiffs(workspace);
  activeId = null; pending = null; forcedId = null; collapsedGroups = {}; expandedEvidence = {};
  $('search').value = ''; $('search-clear').hidden = true;
  $('origin-filter').value = 'all'; $('disposition-filter').value = 'all';
  loadDraft();
  $('overall').value = STATE.overall_note;
  $('overall-dot').hidden = !STATE.overall_note.trim();
  openWorkspace();
  renderAll(true);
  sc.scrollTop = 0;
  updateCurrentSection();
  if (restoredEditor) restoreEditorDraft();
}

function openWorkspace(){
  $('welcome').hidden = true;
  $('details').disabled = false;
  setText($('doc'), STATE.workspace.title);
  $('doc').title = STATE.workspace.title;
  $('frozen-pill').hidden = false;
  setText($('frozen-pill-text'), '冻结版本 · ' + STATE.workspace.snapshot_id);
  var hasPair = !!(STATE.workspace.document.comparison || STATE.workspace.document.bilingual);
  $('modes').hidden = !hasPair;
  $('modes-sep').hidden = !hasPair;
  $('compare').lastChild.textContent = STATE.workspace.document.bilingual ? '双语对照' : '候选稿比较';
  $('export').hidden = !sessionBridge;
  $('download').classList.toggle('btn-primary', !sessionBridge);
  $('download').classList.toggle('btn-secondary', !!sessionBridge);
  $('layout').hidden = false;
  $('download').disabled = false;
  $('export').disabled = !sessionBridge;
  setText($('session-status'), sessionBridge ? (location.hostname === '127.0.0.1' ? '本机会话' : '局域网会话') + ' · ' + sessionBridge.resultPath : '离线审阅 · 请下载结果交给 Agent。');
  $('clear').hidden = false;
  setText($('adapter'), '适配器：' + STATE.workspace.adapter + ' · 格式：' + (FORMAT_LABEL[STATE.workspace.source.format] || STATE.workspace.source.format));
  var workflow = STATE.workspace.workflow;
  var kind = workflow.formal_action === 'gate' ? 'Gate 建议' : workflow.formal_action === 'decision' ? 'Decision 建议' : '咨询性结果';
  setText($('workflow'), workflow.selector ? kind + ' · ' + workflow.selector : kind);
  setText($('handoff'), workflow.handoff_instruction);
  syncMobileNav();
}

function blockById(id){ return blockMap.get(id); }
function assetById(id){ return assets.get(id); }
function headingBlocks(){
  var comparison = STATE.workspace.document.comparison;
  var bilingual = STATE.workspace.document.bilingual;
  if (bilingual) return STATE.workspace.document.blocks.filter(function(b){ return b.kind === 'heading' && b.level <= 4 && b.source_path === STATE.workspace.source.entry_path; });
  var after = comparison ? new Set(comparison.rows.map(function(row){ return row.after_block_id; })) : null;
  return STATE.workspace.document.blocks.filter(function(block){ return block.kind === 'heading' && block.level !== null && block.level <= 4 && (!after || after.has(block.id)); });
}
function sectionName(id){ var block = id ? blockById(id) : null; return block ? block.text : ''; }
function sectionOf(id){ return sections.get(id); }

function agentLocation(item){
  var explicit = locations.get(item.item_id);
  if (explicit) return { blockId: explicit.block_id, start: explicit.start, end: explicit.end };
  var target = item.target;
  if (target.kind === 'quote') {
    var quoted = blockById(target.block_id);
    if (!quoted) return null;
    var start = quoted.text.indexOf(target.exact_quote);
    if (start === -1) return null;
    return { blockId: quoted.id, start: start, end: start + target.exact_quote.length };
  }
  if (target.kind === 'block') {
    var block = blockById(target.block_id);
    if (!block) return null;
    return { blockId: block.id, start: 0, end: block.text.length };
  }
  if (target.kind === 'section') {
    var heading = STATE.workspace.document.blocks.find(function(candidate){ return candidate.kind === 'heading' && candidate.text === target.heading; });
    if (!heading) return null;
    return { blockId: heading.id, start: 0, end: heading.text.length };
  }
  return null;
}

function userLocation(comment){
  var block = blockById(comment.anchor.block_id);
  if (!block) return null;
  if (comment.anchor.kind !== 'text') return { blockId: block.id, start: 0, end: block.text.length };
  if (!Number.isInteger(comment.anchor.start) || !Number.isInteger(comment.anchor.end)) return null;
  if (block.text.slice(comment.anchor.start, comment.anchor.end) !== comment.anchor.exact_quote) return null;
  return { blockId: block.id, start: comment.anchor.start, end: comment.anchor.end };
}

function dispositionKey(item){ var decision = STATE.decisions[item.id]; return decision ? decision.disposition : 'pending'; }
function documentDisposition(itemId){ var decision = STATE.decisions[itemId]; return decision ? (DISPOSITION_LABEL[decision.disposition] || decision.disposition) : DISPOSITION_LABEL.pending; }

function allItems(){
  var list = [];
  STATE.workspace.items.forEach(function(item){
    var location = agentLocation(item);
    list.push({ id: item.item_id, origin: 'agent', item: item, location: location, section: location ? sectionOf(location.blockId) : null, title: item.title, body: item.recommendation.action, quote: item.source_text });
  });
  STATE.comments.forEach(function(comment){
    var location = userLocation(comment);
    list.push({ id: comment.comment_id, origin: 'user', comment: comment, location: location, section: location ? sectionOf(location.blockId) : null, title: comment.comment_id, body: comment.body, quote: comment.anchor.kind === 'image' ? imageMarks.describe(comment.anchor) + ' · ' + comment.anchor.exact_quote : comment.anchor.exact_quote });
  });
  return list;
}

function itemById(id){
  var found = null;
  allItems().forEach(function(entry){ if (entry.id === id) found = entry; });
  return found;
}

function wrapMark(node, mark){
  var element = document.createElement(MARK_ELEMENT[mark] || 'span');
  if (mark === 'link') { element.className = 'mk-link'; element.setAttribute('role', 'link'); element.setAttribute('aria-disabled', 'true'); }
  else if (!MARK_ELEMENT[mark]) element.className = 'mk-' + mark;
  element.append(node);
  return element;
}

function searchRangesForBlock(text, query){
  if (!query) return [];
  var lower = text.toLowerCase(), q = query.toLowerCase(), ranges = [], idx = 0;
  while ((idx = lower.indexOf(q, idx)) !== -1) {
    ranges.push({ start: idx, end: idx + q.length });
    idx += q.length;
  }
  return ranges;
}

function paintBlockText(target, block, marks){
  var runs = block.runs.length > 0 ? block.runs : [{ text: block.text, marks: [] }];
  var runOffsets = [];
  var offset = 0;
  runs.forEach(function(run){ runOffsets.push(offset); offset += run.text.length; });
  var points = [0, block.text.length];
  runs.forEach(function(run, index){ points.push(runOffsets[index]); points.push(runOffsets[index] + run.text.length); });
  marks.forEach(function(mark){ points.push(mark.start); points.push(mark.end); });
  var changes = diffRanges[block.id] || [];
  changes.forEach(function(change){ points.push(change.start); points.push(change.end); });
  var query = $('query').value.trim();
  var hits = searchRangesForBlock(block.text, query);
  var isCurrentHitBlock = hits.length > 0 && searchHitBlocks[searchHitIndex] === block.id;
  hits.forEach(function(hit){ points.push(hit.start); points.push(hit.end); });
  var cuts = points.filter(function(point){ return point >= 0 && point <= block.text.length; }).sort(function(a, b){ return a - b; });
  target.replaceChildren();
  for (var i = 0; i < cuts.length - 1; i++) {
    var start = cuts[i], end = cuts[i + 1];
    if (end <= start) continue;
    var text = block.text.slice(start, end);
    var cover = marks.filter(function(mark){ return mark.start < end && mark.end > start; });
    var runIndex = 0;
    for (var r = 0; r < runs.length; r++) { if (start >= runOffsets[r]) runIndex = r; }
    var node = document.createTextNode(text);
    var marksOfRun = runs[runIndex].marks;
    for (var m = marksOfRun.length - 1; m >= 0; m--) node = wrapMark(node, marksOfRun[m]);
    if (hits.some(function(hit){ return start >= hit.start && end <= hit.end; })) {
      var hitSpan = el('span', 'search-hit' + (isCurrentHitBlock ? ' is-current' : ''));
      hitSpan.append(node);
      node = hitSpan;
    }
    if (changes.some(function(change){ return start >= change.start && end <= change.end; })) {
      var difference = el('span', 'diff-' + (block.id.indexOf('before-') === 0 ? 'before' : 'after'));
      difference.append(node);
      node = difference;
    }
    if (cover.length > 0) {
      var mark = document.createElement('mark');
      mark.className = ((cover.length > 1 ? 'overlap ' : '') + (cover.some(function(entry){ return entry.id === activeId; }) ? 'active' : '')).trim();
      if (cover.length > 1) mark.dataset.overlapCount = String(cover.length);
      if (cover.every(function(entry){ return entry.mine; })) mark.classList.add('mine');
      mark.tabIndex = 0;
      mark.setAttribute('role', 'button');
      mark.setAttribute('aria-label', cover.length > 1 ? cover.length + ' 条批注，按回车查看' : '批注 ' + cover[0].id + '，按回车查看');
      mark.append(node);
      mark.addEventListener('click', function(entries){ return function(event){ if (String(getSelection() && getSelection().toString() || '').length > 0) return; openMarks(entries, event); }; }(cover.slice()));
      mark.addEventListener('keydown', function(entries){ return function(event){ if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMarks(entries, event); } }; }(cover.slice()));
      node = mark;
    }
    target.append(node);
  }
}

function textTarget(block, tag){
  var target = document.createElement(tag);
  target.className = 'text-target';
  target.dataset.textTarget = '';
  target.dataset.blockId = block.id;
  target.tabIndex = WHOLE_KINDS.indexOf(block.kind) !== -1 ? -1 : 0;
  if (block.kind === 'heading') { target.id = 'section-' + block.id; target.tabIndex = -1; target.dataset.heading = block.id; }
  return target;
}

function wholeButton(block){
  var label = block.kind === 'image' ? '图片批注' : block.kind === 'citation' ? '引用批注' : block.kind === 'formula' ? '公式批注'
    : block.kind === 'table-cell' ? '整格批注' : block.kind === 'paragraph' || block.kind === 'heading' ? '批注此块' : (KIND_LABEL[block.kind] || block.kind) + '批注';
  var control = button('', function(){ addWhole(block.id); }, 'whole');
  control.title = label;
  control.setAttribute('aria-label', label);
  control.append(rsIcon('edit', 12), el('span', '', label));
  return control;
}

var MATH_NS = 'http://www.w3.org/1998/Math/MathML';
function mathRow(nodes){ return { type: 'mrow', children: nodes || [] }; }
function mathElement(node){
  var element = document.createElementNS(MATH_NS, node.type);
  if (node.type === 'mi' || node.type === 'mn' || node.type === 'mo' || node.type === 'mtext') {
    element.append(document.createTextNode(node.text || ''));
    return element;
  }
  var children = node.type === 'mfrac' ? [mathRow(node.num), mathRow(node.den)]
    : node.type === 'msqrt' ? [mathRow(node.body)]
    : node.type === 'msub' ? [node.base, mathRow(node.sub)]
    : node.type === 'msup' ? [node.base, mathRow(node.sup)]
    : node.type === 'msubsup' ? [node.base, mathRow(node.sub), mathRow(node.sup)]
    : mathRow(node.children).children;
  children.forEach(function(child){ element.append(mathElement(child)); });
  return element;
}

var mathTags = new Set('math mrow mi mn mo mtext ms mspace mfrac mroot msqrt msub msup msubsup mover munder munderover mtable mtr mtd mpadded mstyle mphantom menclose mmultiscripts mprescripts none semantics'.split(' '));
var mathAttrs = new Set('mathvariant mathsize displaystyle scriptlevel accent accentunder fence separator stretchy symmetric movablelimits largeop lspace rspace linethickness width height depth voffset rowspacing columnspacing columnalign rowalign notation minsize maxsize'.split(' '));
function preparedMath(block){
  if (!block.mathml || block.mathml.length > 65536 || block.mathml.includes('<!')) return null;
  var parsed = new DOMParser().parseFromString(block.mathml, 'application/xml').documentElement;
  if (parsed.localName !== 'math') return null;
  function build(node, depth){
    if (node.nodeType === 3) return document.createTextNode(node.data);
    if (!mathTags.has(node.localName) || depth > 80) throw new Error('Unsupported MathML');
    var element = document.createElementNS(MATH_NS, node.localName);
    for (var attr of node.attributes) if (mathAttrs.has(attr.name)) element.setAttribute(attr.name, attr.value);
    for (var child of node.childNodes) if (child.localName !== 'annotation') element.append(build(child, depth + 1));
    return element;
  }
  try { return build(parsed, 0); } catch { return null; }
}

modal.addEventListener('close', function(){ if (!modal.open) imageMarks.destroy(); });
function inspect(block, wrap, selectedId){
  var image = wrap.querySelector('img');
  var view = image ? image.cloneNode() : el('pre', '', block.text);
  if (image) view.loading = 'eager';
  setText($('modalTitle'), image ? block.text || '图片' : '公式源码');
  $('viewer').replaceChildren(view);
  modal.showModal();
  if (image) imageMarks.mount($('viewer'), block, selectedId);
}

function objectMenu(block, wrap){
  var menu = $('overlap-menu');
  var rect = wrap.getBoundingClientRect();
  var head = el('div', 'overlap-menu-head');
  var closeBtn = button('', function(){ menu.hidden = true; }, 'icon-btn');
  closeBtn.style.width = '22px'; closeBtn.style.height = '22px';
  closeBtn.setAttribute('aria-label', '关闭菜单');
  closeBtn.append(rsIcon('x', 13));
  head.append(el('span', '', KIND_LABEL[block.kind] || '对象操作'), closeBtn);
  menu.replaceChildren(head, button('添加整块批注', function(){ menu.hidden = true; addWhole(block.id); }, 'btn btn-primary btn-xs'));
  if (block.kind !== 'citation') menu.append(button(block.kind === 'image' ? '查看大图并批注' : '查看源码', function(){ menu.hidden = true; inspect(block, wrap); }, 'btn btn-surface btn-xs'));
  (decorated.get(block.id) || []).forEach(function(entry){
    var item = itemById(entry.id);
    if (item) menu.append(button((item.origin === 'agent' ? 'Agent' : '我的批注') + ' · ' + item.body.slice(0, 26), function(){ menu.hidden = true; activate(entry.id, true); }, 'overlap-item-btn'));
  });
  menu.hidden = false;
  var pos = rsClampPopup(rect.left + rect.width / 2 - menu.offsetWidth / 2, rect.bottom + 6, menu.offsetWidth, menu.offsetHeight);
  menu.style.left = pos.left + 'px';
  menu.style.top = pos.top + 'px';
  var firstBtn = menu.querySelector('button:not(.icon-btn)');
  if (firstBtn) firstBtn.focus({ preventScroll: true });
}

function makeBlock(block, inline){
  var isInline = !!inline;
  var wrap = el(isInline ? 'span' : 'div', 'review-block ' + block.kind + (isInline ? ' inline' : ''));
  wrap.dataset.blockWrap = wrap.dataset.blockId = block.id;
  wraps.set(block.id, wrap);
  var object = WHOLE_KINDS.includes(block.kind);
  var control = wholeButton(block);
  if (!object) wrap.append(control);
  else {
    wrap.classList.add('obj');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'button');
    wrap.setAttribute('aria-label', control.title + ' · ' + block.text);
    wrap.onclick = function(e){
      if (e.target.closest('mark') || !getSelection().isCollapsed) return;
      objectMenu(block, wrap);
    };
    wrap.onkeydown = function(e){
      if (e.target === wrap && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); objectMenu(block, wrap); }
    };
  }
  if (block.kind === 'image') {
    var asset = assetById(block.resource_id);
    var image = document.createElement('img');
    image.alt = block.text || '图片';
    image.loading = 'lazy';
    image.onerror = function(){ image.replaceWith(el('span', 'kind-note', '无法解码图片 · ' + (asset.source_path || asset.id))); };
    image.src = 'data:' + asset.mime + ';base64,' + asset.base64;
    wrap.append(image, textTarget(block, 'span'));
  } else if (block.kind === 'formula') {
    var math = preparedMath(block);
    if (!math && block.display === undefined && !block.mathml && block.text.length < 4096) {
      try {
        math = document.createElementNS(MATH_NS, 'math');
        math.append(mathElement(parseTex(block.text)));
      } catch { math = null; }
    }
    if (math) {
      math.setAttribute('class', 'math-render');
      math.setAttribute('display', isInline ? 'inline' : 'block');
      wrap.append(math);
    }
    var tex = textTarget(block, 'span');
    tex.classList.add('tex-source');
    tex.hidden = !!math;
    wrap.append(tex);
  } else {
    var tag = isInline || block.kind === 'citation' ? 'span' : block.kind === 'heading' ? 'h' + Math.min(4, block.level) : block.kind === 'code' || block.kind === 'raw-source' ? 'pre' : block.kind === 'table-cell' ? 'div' : 'p';
    wrap.append(textTarget(block, tag));
  }
  if (block.note) wrap.append(el('span', 'kind-note', block.note));
  return wrap;
}

function sameGroup(a, b){
  if (a.table || b.table) return a.table && b.table && a.table.id === b.table.id;
  if (a.kind === 'table-cell' && b.kind === 'table-cell') return true;
  return a.flow !== undefined && a.flow === b.flow;
}

function renderGroup(parent, group){
  var first = group[0];
  if (first.table || first.kind === 'table-cell') {
    var frame = el('div', 'table'), table = el('table');
    var row, cell, last;
    group.forEach(function(block){
      var t = block.table;
      if (!row || (t && t.row) !== (last && last.row)) { row = el('tr'); table.append(row); cell = null; }
      if (!cell || !t || t.column !== (last && last.column)) {
        cell = el(t && t.header ? 'th' : 'td');
        if (t && t.rowspan) cell.rowSpan = t.rowspan;
        if (t && t.colspan) cell.colSpan = t.colspan;
        row.append(cell);
      }
      cell.append(makeBlock(block, block.flow !== undefined || block.display === false));
      last = t;
    });
    frame.append(table); parent.append(frame);
  } else if (group.length > 1 || first.display === false) {
    var line = el(first.kind === 'heading' ? 'h' + Math.min(4, first.level) : 'p');
    group.forEach(function(block){ line.append(makeBlock(block, true)); });
    parent.append(line);
  } else {
    parent.append(makeBlock(first, false));
  }
}

function renderSequence(parent, blocks){
  for (var i = 0; i < blocks.length;) {
    var group = [blocks[i++]];
    while (i < blocks.length && sameGroup(group[0], blocks[i])) group.push(blocks[i++]);
    renderGroup(parent, group);
  }
}

function renderPaper(){
  wraps.clear(); headingNodes = []; delete paper.dataset.ready;
  paper.replaceChildren();
  var doc = STATE.workspace.document, source = STATE.workspace.source, title = STATE.workspace.title;
  var comparison = doc.comparison, pair = doc.bilingual;
  paper.classList.toggle('comparing', !!comparison || !!pair);
  paper.classList.toggle('bilingual', !!pair);
  setComparison(true);

  var metaTop = el('div', 'paper-meta-top');
  metaTop.append(
    el('span', '', (FORMAT_LABEL[source.format] || source.format) + ' · ' + source.entry_path + '（冻结只读）'),
    el('span', '', doc.blocks.length + ' 个区块 · ' + STATE.workspace.items.length + ' 条 Agent 审阅项'),
  );
  paper.append(metaTop);

  if (!doc.blocks[0] || doc.blocks[0].kind !== 'heading') paper.append(el('h1', '', title));
  if (source.capture_limitations.length) paper.append(el('p', 'kind-note', source.capture_limitations.join('；')));
  if (pair) {
    var labels = el('div', 'compare-label');
    labels.append(el('span', 'after', '原文 · ' + pair.source_language), el('span', 'before', '译文 · ' + pair.translation_language));
    paper.append(labels);
    pair.rows.forEach(function(row){
      var line = el('div', 'compare-row');
      ['source', 'translation'].forEach(function(side){
        var column = el('section', 'compare-side ' + (side === 'source' ? 'after' : 'before'));
        column.lang = pair[side + '_language'];
        column.setAttribute('aria-label', (side === 'source' ? '原文' : '译文') + ' · ' + column.lang);
        renderSequence(column, row[side].map(blockById));
        line.append(column);
      });
      paper.append(line);
    });
  } else if (comparison) {
    var label = el('div', 'compare-label');
    label.append(el('span', 'before', '本轮原文 · ' + comparison.base_path), el('span', 'after', '候选稿 · ' + source.entry_path));
    paper.append(label);
    for (var i = 0; i < comparison.rows.length;) {
      var row = el('div', 'compare-row'), before = el('section', 'compare-side before'), after = el('section', 'compare-side after');
      before.setAttribute('aria-label', '本轮原文'); after.setAttribute('aria-label', '候选稿');
      var left = [], right = [];
      do {
        var cpair = comparison.rows[i++];
        left.push(blockById(cpair.before_block_id)); right.push(blockById(cpair.after_block_id));
      } while (i < comparison.rows.length && sameGroup(left[0], blockById(comparison.rows[i].before_block_id)) && sameGroup(right[0], blockById(comparison.rows[i].after_block_id)));
      renderGroup(before, left); renderGroup(after, right); row.append(before, after); paper.append(row);
    }
  } else {
    renderSequence(paper, doc.blocks);
  }
  headingNodes = headingBlocks().map(function(b){ return wraps.get(b.id); }).filter(Boolean);
}

function renderOutline(){
  var nav = $('outline'), query = $('query').value.trim().toLowerCase();
  nav.replaceChildren();
  searchHitBlocks = [];
  if (query) {
    blockMap.forEach(function(block){
      var pos = block.text.toLowerCase().indexOf(query);
      if (pos < 0) return;
      searchHitBlocks.push(block.id);
      var idx = searchHitBlocks.length - 1;
      var btn = button(block.text.slice(Math.max(0, pos - 12), pos + 46), function(){
        searchHitIndex = idx;
        updateSearchMatchBar();
        jump(block.id, true);
        updateMarks();
      }, 'result' + (idx === searchHitIndex ? ' current' : ''));
      nav.append(btn);
    });
    updateSearchMatchBar();
    if (!nav.childElementCount) nav.append(el('div', 'empty-state', '未找到匹配的正文内容'));
    return;
  }
  updateSearchMatchBar();
  var headings = headingBlocks();
  setText($('toc-count'), headings.length + ' 节');
  if (!headings.length) {
    nav.append(el('div', 'empty-state', '文稿没有章节标题'));
    return;
  }
  var top = headings.reduce(function(level, h){ return Math.min(level, h.level); }, 6);
  headings.forEach(function(block){
    if (folded && block.level !== top) return;
    var link = button(block.text, function(){ jump(block.id, true); }, 'level-' + block.level);
    link.title = '跳到 ' + block.text;
    link.dataset.sectionLink = block.id;
    nav.append(link);
  });
  updateCurrentSection();
}

function updateMarks(){
  var next = new Map();
  var query = $('query').value.trim();
  allItems().forEach(function(item){
    if (!item.location) return;
    var loc = item.location;
    if (!next.has(loc.blockId)) next.set(loc.blockId, []);
    next.get(loc.blockId).push({ id: item.id, start: loc.start, end: loc.end, mine: item.origin === 'user', active: item.id === activeId });
  });
  var dirty = (paper.dataset.ready && !query) ? new Set([].concat(Array.from(decorated.keys()), Array.from(next.keys()))) : blockMap.keys();
  dirty.forEach(function(id){
    var marks = next.get(id) || [];
    if (paper.dataset.ready && !query && JSON.stringify(marks) === JSON.stringify(decorated.get(id))) return;
    var wrap = wraps.get(id);
    if (!wrap) return;
    var target = wrap.querySelector('[data-text-target]');
    if (target) paintBlockText(target, blockById(id), marks);
    wrap.classList.toggle('targeted', marks.length > 0);
    wrap.classList.toggle('active', marks.some(function(m){ return m.active; }));
  });
  paper.dataset.ready = '1';
  decorated = next;
  if (modal.open) imageMarks.refresh(activeId);
  if (composer.open && anchorDraft) syncComposerRange();
}

var currentLink = null;
function updateCurrentSection(){
  if (!STATE) return;
  var y = sc.scrollTop, range = sc.scrollHeight - sc.clientHeight;
  var pct = range > 0 ? Math.round(y / range * 100) : 100;
  setText($('percent'), pct + '%');
  $('fill').style.width = pct + '%';
  if (!headingNodes.length) return;
  var top = sc.getBoundingClientRect().top + 95;
  var lo = 0, hi = headingNodes.length;
  while (lo < hi) {
    var mid = (lo + hi) >> 1;
    if (headingNodes[mid].getBoundingClientRect().top <= top) lo = mid + 1; else hi = mid;
  }
  var id = headingNodes[Math.max(0, lo - 1)].dataset.blockId;
  if (currentLink && currentLink.isConnected && currentLink.dataset.sectionLink === id) return;
  if (currentLink) { currentLink.classList.remove('current'); currentLink.removeAttribute('aria-current'); }
  currentLink = $('outline').querySelector('[data-section-link="' + id + '"]');
  if (currentLink) { currentLink.classList.add('current'); currentLink.setAttribute('aria-current', 'true'); }
}

function jump(blockId, focus){
  var wrap = wraps.get(blockId);
  if (!wrap) return;
  if (wrap.closest('.before')) setComparison(true);
  if (narrow.matches) panes(false, false);
  var y = sc.scrollTop;
  var target = wrap.querySelector('mark.active') || wrap;
  var nextTop = sc.scrollTop + target.getBoundingClientRect().top - sc.getBoundingClientRect().top - sc.clientHeight * 0.23;
  sc.scrollTop = Math.max(0, nextTop);
  if (Math.abs(y - sc.scrollTop) > 20) { stops.push(y); updateBackButton(); }
  wrap.classList.add('flash');
  setTimeout(function(){ wrap.classList.remove('flash'); }, 1100);
  if (focus) {
    var focusEl = wrap.matches('.obj') ? wrap : wrap.querySelector('[data-text-target]');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }
}

function rangeOffset(target, node, offset){
  var range = document.createRange();
  range.selectNodeContents(target);
  range.setEnd(node, offset);
  return range.toString().length;
}

function pointAtOffset(target, offset){
  var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  var remaining = Math.max(0, Number(offset) || 0), node;
  while ((node = walker.nextNode())) {
    if (remaining <= node.nodeValue.length) return { node: node, offset: remaining };
    remaining -= node.nodeValue.length;
  }
  return { node: target, offset: target.childNodes.length };
}

function rangeForOffsets(target, start, end){
  var first = pointAtOffset(target, start), last = pointAtOffset(target, end);
  var range = document.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset);
  return range;
}

function editorRange(){
  if (!anchorDraft || anchorDraft.anchor.kind !== 'text') return null;
  var block = blockById(anchorDraft.anchor.block_id);
  var wrap = block && wraps.get(block.id);
  var target = wrap && wrap.querySelector('[data-text-target]');
  if (!block || !target || !isDraftAnchorUsable(anchorDraft.anchor)) return null;
  return { block: block, target: target, range: rangeForOffsets(target, anchorDraft.anchor.start, anchorDraft.anchor.end) };
}

function clearRangeHighlight(){
  if (window.CSS && CSS.highlights) CSS.highlights.delete('review-range');
}

function updateRangeHighlight(){
  clearRangeHighlight();
  var draft = editorRange();
  if (draft && window.CSS && CSS.highlights) CSS.highlights.set('review-range', new Highlight(draft.range));
}

function hideRangeHandles(){
  $('range-handles').hidden = true;
}

function caretRect(target, offset, end){
  var position = pointAtOffset(target, offset);
  var range = document.createRange();
  range.setStart(position.node, position.offset);
  range.setEnd(position.node, position.offset);
  var rect = range.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) {
    var from = end ? Math.max(0, offset - 1) : offset;
    var to = end ? offset : Math.min(target.textContent.length, offset + 1);
    rect = rangeForOffsets(target, from, to).getBoundingClientRect();
  }
  if (!rect || (!rect.width && !rect.height)) rect = target.getBoundingClientRect();
  return rect;
}

function positionRangeHandles(){
  var draft = editorRange();
  if (!draft || !anchorDraft || anchorDraft.reselecting) { hideRangeHandles(); return; }
  var startRect = caretRect(draft.target, anchorDraft.anchor.start, false);
  var endRect = caretRect(draft.target, anchorDraft.anchor.end, true);
  var startHandle = $('range-start'), endHandle = $('range-end');
  startHandle.style.left = startRect.left + 'px';
  startHandle.style.top = startRect.top + 'px';
  startHandle.style.height = Math.max(18, startRect.height) + 'px';
  endHandle.style.left = endRect.right + 'px';
  endHandle.style.top = endRect.top + 'px';
  endHandle.style.height = Math.max(18, endRect.height) + 'px';
  startHandle.setAttribute('aria-valuemin', '0');
  startHandle.setAttribute('aria-valuemax', String(anchorDraft.anchor.end - 1));
  startHandle.setAttribute('aria-valuenow', String(anchorDraft.anchor.start));
  startHandle.setAttribute('aria-valuetext', String(anchorDraft.anchor.start + 1));
  endHandle.setAttribute('aria-valuemin', String(anchorDraft.anchor.start + 1));
  endHandle.setAttribute('aria-valuemax', String(draft.block.text.length));
  endHandle.setAttribute('aria-valuenow', String(anchorDraft.anchor.end));
  endHandle.setAttribute('aria-valuetext', String(anchorDraft.anchor.end));
  $('range-handles').hidden = false;
}

function syncComposerRange(){
  if (!anchorDraft) { hideRangeHandles(); clearRangeHighlight(); return; }
  var anchor = anchorDraft.anchor, block = blockById(anchor.block_id);
  if (!block) return;
  composer.querySelector('.popover-range').hidden = WHOLE_KINDS.includes(block.kind);
  setText($('excerpt'), anchor.exact_quote || '整段批注');
  setText($('composer-loc'), sectionName(sectionOf(anchor.block_id)) || KIND_LABEL[block.kind] || '当前区块');
  var valid = isDraftAnchorUsable(anchor);
  setText($('range-status'), anchorDraft.reselecting ? '请在单个区块内重新选择文字' :
    valid ? (anchor.kind === 'whole' ? '整段 · ' + anchor.exact_quote.length + ' 字符' : '文字范围 · ' + (anchor.end - anchor.start) + ' 字符') : '范围无效');
  $('range-drag-tip').hidden = anchor.kind !== 'text' || anchorDraft.reselecting;
  $('composer-whole').disabled = anchor.kind === 'whole';
  $('composer-range-reset').disabled = !anchorDraft.originalAnchor || JSON.stringify(anchor) === JSON.stringify(anchorDraft.originalAnchor);
  $('confirm').disabled = !$('body').value.trim() || !valid;
  updateRangeHighlight();
  if (anchor.kind === 'text' && valid) positionRangeHandles(); else hideRangeHandles();
}

function offsetAtPoint(target, clientX, clientY){
  var block = blockById(target.dataset.blockId);
  if (!block) return 0;
  var rect = target.getBoundingClientRect();
  if (clientY <= rect.top) return 0;
  if (clientY >= rect.bottom) return block.text.length;
  var x = Math.max(rect.left + 1, Math.min(rect.right - 1, clientX));
  var y = Math.max(rect.top + 1, Math.min(rect.bottom - 1, clientY));
  var caret = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
  if (!caret && document.caretPositionFromPoint) {
    var position = document.caretPositionFromPoint(x, y);
    if (position) caret = { startContainer: position.offsetNode, startOffset: position.offset };
  }
  if (caret && target.contains(caret.startContainer)) return rangeOffset(target, caret.startContainer, caret.startOffset);
  if (clientX <= rect.left) return 0;
  if (clientX >= rect.right) return block.text.length;
  return null;
}

function replaceEditorAnchor(anchor){
  if (!anchorDraft) return;
  var reposition = anchorDraft.reselecting;
  anchorDraft.anchor = anchor;
  anchorDraft.reselecting = false;
  syncComposerRange();
  if (reposition) {
    var draft = editorRange();
    if (draft) positionComposer(draft.range.getBoundingClientRect());
  }
  save();
}

function adjustBoundary(endpoint, offset){
  if (!anchorDraft || anchorDraft.anchor.kind !== 'text') return;
  var anchor = anchorDraft.anchor, block = blockById(anchor.block_id);
  if (!block) return;
  var start = anchor.start, end = anchor.end;
  if (offset === null) return;
  if (endpoint === 'start') start = Math.max(0, Math.min(end - 1, offset));
  else end = Math.max(start + 1, Math.min(block.text.length, offset));
  // UTF-16 offsets cannot separate a surrogate pair.
  if (/^[\uDC00-\uDFFF]$/.test(block.text[start])) start += start > anchor.start && start + 1 < end ? 1 : -1;
  if (/^[\uDC00-\uDFFF]$/.test(block.text[end])) end += end < anchor.end && end - 1 > start ? -1 : 1;
  if (!block.text.slice(start, end).trim()) return;
  if (start === anchor.start && end === anchor.end) return;
  replaceEditorAnchor(makeTextAnchor(block, start, end, STATE.workspace.snapshot_id));
}

function startRangeDrag(endpoint, event){
  if (!anchorDraft || anchorDraft.anchor.kind !== 'text') return;
  event.preventDefault();
  event.stopPropagation();
  anchorDraft.reselecting = false;
  rangeDrag = { endpoint: endpoint, pointerId: event.pointerId };
  var handle = $(endpoint === 'start' ? 'range-start' : 'range-end');
  handle.focus({ preventScroll: true });
  if (event.isTrusted) handle.setPointerCapture(event.pointerId);
  $('range-handles').classList.add('dragging');
}

function clearPending(){ pending = null; $('selection-action').hidden = true; }

function captureSelection(){
  if (!STATE) return;
  var selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) { clearPending(); return; }
  var range = selection.getRangeAt(0);
  var startNode = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  var endNode = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
  var startTarget = startNode && startNode.closest ? startNode.closest('[data-text-target]') : null;
  var endTarget = endNode && endNode.closest ? endNode.closest('[data-text-target]') : null;
  if (!startTarget || startTarget !== endTarget) {
    clearPending();
    notify('这次选区跨越了不同内容块，请在单一段落、单元格或对象内选择。');
    return;
  }
  var block = blockById(startTarget.dataset.blockId);
  if (!block) return;
  if (WHOLE_KINDS.indexOf(block.kind) !== -1) { clearPending(); notify('公式、图片和引用标记请使用整体批注按钮。'); return; }
  var first = rangeOffset(startTarget, range.startContainer, range.startOffset);
  var last = rangeOffset(startTarget, range.endContainer, range.endOffset);
  if (last <= first || !block.text.slice(first, last).trim()) { clearPending(); return; }
  if (composer.open && anchorDraft) {
    clearPending();
    if (anchorDraft.reselecting) replaceEditorAnchor(makeTextAnchor(block, first, last, STATE.workspace.snapshot_id));
    return;
  }
  pending = { blockId: block.id, start: first, end: last };
  var rect = range.getBoundingClientRect();
  var action = $('selection-action');
  action.hidden = false;
  var pos = rsClampPopup(rect.left + rect.width / 2 - action.offsetWidth / 2, rect.bottom + 8, action.offsetWidth || 110, action.offsetHeight || 34);
  action.style.left = pos.left + 'px';
  action.style.top = pos.top + 'px';
}

function nextCommentId(){
  var used = Object.create(null);
  STATE.workspace.items.forEach(function(item){ used[item.item_id] = true; });
  STATE.comments.forEach(function(comment){ used[comment.comment_id] = true; });
  var index = 1;
  while (used['U-' + String(index).padStart(3, '0')]) index += 1;
  return 'U-' + String(index).padStart(3, '0');
}

function closeComposer(restoreFocus, persist){
  if (!composer.open) return;
  var blockId = anchorDraft ? anchorDraft.anchor.block_id : null;
  anchorDraft = null;
  rangeDrag = null;
  $('range-handles').classList.remove('dragging');
  composer.close();
  if (modal.open) imageMarks.refresh(activeId);
  if (window.CSS && CSS.highlights) CSS.highlights.delete('note');
  clearRangeHighlight();
  hideRangeHandles();
  if (getSelection()) getSelection().removeAllRanges();
  if (persist !== false) persistDraft();
  if (restoreFocus && blockId && !modal.open) {
    var wrap = wraps.get(blockId);
    var target = wrap && (wrap.matches('.obj') ? wrap : wrap.querySelector('[data-text-target]'));
    if (target) target.focus({ preventScroll: true });
  }
}

function positionComposer(rect){
  var width = composer.offsetWidth, height = composer.offsetHeight;
  var left = rect.left, top = rect.bottom + 10;
  if (anchorDraft.anchor.kind === 'image') {
    left = innerWidth - width - 18;
    top = innerHeight - height - 18;
  } else if (top + height + 12 > innerHeight) {
    if (rect.top >= height + 22) top = rect.top - height - 10;
    else if (rect.right + width + 22 <= innerWidth) left = rect.right + 10;
    else if (rect.left >= width + 22) left = rect.left - width - 10;
    else top = rect.top > innerHeight / 2 ? 12 : innerHeight - height - 12;
  }
  var pos = rsClampPopup(left, top, width, height);
  composer.style.left = pos.left + 'px';
  composer.style.top = pos.top + 'px';
}

composer.addEventListener('cancel', function(event){ event.preventDefault(); closeComposer(true); });
function commitComment(anchor, comment, initialBody){
  var wrap = wraps.get(anchor.block_id);
  var target = wrap && wrap.querySelector('[data-text-target]');
  var range = anchor.kind === 'text' && target && isDraftAnchorUsable(anchor) ? rangeForOffsets(target, anchor.start, anchor.end) : null;
  var rect = (range && range.getBoundingClientRect()) || (wrap && wrap.getBoundingClientRect()) || { left: 120, bottom: 120 };
  anchorDraft = {
    anchor: structuredClone(anchor),
    comment: comment || null,
    originalAnchor: structuredClone(comment ? comment.anchor : anchor),
    reselecting: false,
  };
  clearPending();
  $('body').value = initialBody !== undefined ? initialBody : comment ? comment.body : '';
  if (anchor.kind === 'image') {
    if (!modal.open) inspect(blockById(anchor.block_id), wrap, comment && comment.comment_id);
    imageMarks.refresh(comment && comment.comment_id, comment ? null : anchor.mark);
    composer.showModal();
  } else if (!composer.open) composer.show();
  syncComposerRange();
  positionComposer(rect);
  $('body').focus();
}

function restoreEditorDraft(){
  var editor = restoredEditor;
  restoredEditor = null;
  if (!editor || !isDraftAnchorUsable(editor.anchor)) return;
  commitComment(editor.anchor, editor.comment, editor.body);
}

click('composer-reselect', function(){
  if (!anchorDraft) return;
  anchorDraft.reselecting = true;
  syncComposerRange();
  var draft = anchorDraft.anchor.kind === 'text' && wraps.get(anchorDraft.anchor.block_id);
  var target = draft && draft.querySelector('[data-text-target]');
  if (target) target.focus({ preventScroll: true });
  notify('在任一段落内重新选字即可调整范围。');
});
click('composer-whole', function(){
  if (!anchorDraft) return;
  var block = blockById(anchorDraft.anchor.block_id);
  if (block) replaceEditorAnchor(makeWholeAnchor(block, STATE.workspace.snapshot_id));
});
click('composer-range-reset', function(){
  if (!anchorDraft || !anchorDraft.originalAnchor) return;
  replaceEditorAnchor(structuredClone(anchorDraft.originalAnchor));
});
$('range-start').addEventListener('pointerdown', function(event){ startRangeDrag('start', event); });
$('range-end').addEventListener('pointerdown', function(event){ startRangeDrag('end', event); });
window.addEventListener('pointermove', function(event){
  if (!rangeDrag || event.pointerId !== rangeDrag.pointerId || !anchorDraft || anchorDraft.anchor.kind !== 'text') return;
  var wrap = wraps.get(anchorDraft.anchor.block_id);
  var target = wrap && wrap.querySelector('[data-text-target]');
  var block = blockById(anchorDraft.anchor.block_id);
  if (!target || !block) return;
  event.preventDefault();
  adjustBoundary(rangeDrag.endpoint, offsetAtPoint(target, event.clientX, event.clientY));
});
function stopRangeDrag(event){
  if (!rangeDrag || event.pointerId !== rangeDrag.pointerId) return;
  rangeDrag = null;
  $('range-handles').classList.remove('dragging');
}
window.addEventListener('pointerup', stopRangeDrag);
window.addEventListener('pointercancel', stopRangeDrag);
[['range-start', 'start'], ['range-end', 'end']].forEach(function(pair){
  $(pair[0]).addEventListener('keydown', function(event){
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    var offset = anchorDraft.anchor[pair[1]];
    adjustBoundary(pair[1], event.key === 'Home' ? 0 : event.key === 'End' ? Infinity : offset + (event.key === 'ArrowLeft' ? -1 : 1));
  });
});
click('cancel', function(){ closeComposer(true, true); });
click('composer-x', function(){ closeComposer(true, true); });
$('body').addEventListener('input', function(){
  $('confirm').disabled = !$('body').value.trim() || !anchorDraft || !isDraftAnchorUsable(anchorDraft.anchor);
  save();
});
$('body').addEventListener('keydown', function(e){
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('confirm').click(); }
  else if (e.key === 'Escape') { e.preventDefault(); closeComposer(true); }
});
click('confirm', function(){
  var body = $('body').value;
  if (!body.trim() || !anchorDraft || !isDraftAnchorUsable(anchorDraft.anchor)) return;
  var comment = anchorDraft.comment, anchor = anchorDraft.anchor;
  var changed = !comment || body !== comment.body || JSON.stringify(anchor) !== JSON.stringify(comment.anchor);
  if (changed) remember();
  var note = comment || { comment_id: nextCommentId(), origin: 'user' };
  note.body = body;
  note.anchor = structuredClone(anchor);
  if (!comment) STATE.comments.push(note);
  retryResult = null;
  closeComposer(false);
  activate(note.comment_id, true);
});

function addText(blockId, start, end){
  var block = blockById(blockId);
  if (block) commitComment(makeTextAnchor(block, start, end, STATE.workspace.snapshot_id), null);
}
function addWhole(blockId){
  var block = blockById(blockId);
  if (block) commitComment(makeWholeAnchor(block, STATE.workspace.snapshot_id), null);
}
function removeComment(id){
  remember();
  STATE.comments = STATE.comments.filter(function(comment){ return comment.comment_id !== id; });
  if (activeId === id) activeId = null;
  if (forcedId === id) forcedId = null;
  save();
  renderAll(false);
  notify('批注已从草稿移除；已导出的旧快照不受影响。', {
    undo: function(){ restore(undos, redos); },
  });
}

function openMarks(cover, event){
  if (cover.length === 1) { activate(cover[0].id, true); return; }
  showOverlap(cover, event);
}
function showOverlap(cover, event){
  var menu = $('overlap-menu');
  var head = el('div', 'overlap-menu-head');
  var closeBtn = button('', function(){ menu.hidden = true; }, 'icon-btn');
  closeBtn.style.width = '22px'; closeBtn.style.height = '22px';
  closeBtn.setAttribute('aria-label', '关闭菜单');
  closeBtn.append(rsIcon('x', 13));
  head.append(el('span', '', '此处包含 ' + cover.length + ' 条重叠批注'), closeBtn);
  menu.replaceChildren(head);
  cover.forEach(function(entry){
    var item = itemById(entry.id);
    var opt = button('', function(){ menu.hidden = true; activate(entry.id, true); }, 'overlap-item-btn');
    var top = el('div', 'row');
    top.append(el('span', 'badge ' + (item && item.origin === 'agent' ? 'badge-agent' : 'badge-user'), item && item.origin === 'agent' ? 'Agent 审阅项' : '我的批注'), el('span', 'subtle', entry.id));
    opt.append(top, el('span', 'od-truncate', item ? item.body : entry.id));
    menu.append(opt);
  });
  menu.hidden = false;
  var x = event && event.clientX ? event.clientX : window.innerWidth / 2;
  var y = event && event.clientY ? event.clientY : window.innerHeight / 2;
  var pos = rsClampPopup(x, y + 8, menu.offsetWidth || 276, menu.offsetHeight || 180);
  menu.style.left = pos.left + 'px';
  menu.style.top = pos.top + 'px';
  var first = menu.querySelector('.overlap-item-btn');
  if (first) first.focus();
}

function activate(id, fromDocument){
  var item = itemById(id);
  if (!item) return;
  activeId = id;
  if (fromDocument) {
    panes(!narrow.matches && leftOpen, true);
    forcedId = id;
    collapsedGroups[item.section || 'top'] = false;
  }
  renderCards();
  updateMarks();
  renderStatus();
  var card = $('cards').querySelector('[data-card-id="' + id + '"]');
  if (card) rsScrollIntoContainer($('cards'), card, { block: 'nearest' });
  if (fromDocument) {
    if (card) {
      var field = card.querySelector('textarea, .disp-btn, .expand');
      if (field) field.focus({ preventScroll: true });
    }
  } else if (item.location) {
    jump(item.location.blockId, false);
    if (item.comment && item.comment.anchor.kind === 'image' && !modal.open) {
      inspect(blockById(item.location.blockId), wraps.get(item.location.blockId), id);
    }
  }
}

function toggleCard(id){
  if (activeId !== id) { expandedEvidence[id] = true; activate(id, false); return; }
  expandedEvidence[id] = !expandedEvidence[id];
  renderCards();
}

function isVisibleItem(item){
  var origin = $('origin-filter').value;
  var disposition = $('disposition-filter').value;
  var query = $('search').value.trim().toLowerCase();
  if (origin !== 'all' && item.origin !== origin) return false;
  if (disposition !== 'all') { if (item.origin !== 'agent' || dispositionKey(item) !== disposition) return false; }
  if (!query) return true;
  var haystack = [item.id, item.title || '', item.body || '', item.quote || '', item.section ? sectionName(item.section) : '', item.origin === 'agent' ? item.item.recommendation.rationale : ''].join(' ').toLowerCase();
  return haystack.indexOf(query) !== -1;
}

function groupItems(items){
  var byKey = Object.create(null);
  var order = [];
  function bucket(key, title){ if (!byKey[key]) { byKey[key] = { key: key, title: title, items: [] }; order.push(key); } return byKey[key]; }
  items.forEach(function(item){
    if (!item.location) bucket('unlocated', '未定位到正文').items.push(item);
    else if (item.section) bucket(item.section, sectionName(item.section)).items.push(item);
    else bucket('top', '正文').items.push(item);
  });
  return order.map(function(key){ return byKey[key]; }).filter(function(group){ return group.items.length > 0; });
}

function editArea(value, label, onEdit){
  var field = document.createElement('textarea');
  field.value = value || '';
  field.spellcheck = true;
  field.setAttribute('aria-label', label);
  field.addEventListener('focus', function(){ field.addEventListener('input', remember, { once: true }); }, { once: true });
  field.addEventListener('input', function(){ onEdit(field.value); save(); });
  return field;
}

function sideLabel(id){
  var pair = STATE.workspace.document.bilingual;
  if (pair) return blockById(id).source_path === pair.translation_path ? '译文 · ' + pair.translation_language : '原文 · ' + pair.source_language;
  if (STATE.workspace.document.comparison) return positions.get(id) % 2 ? '候选稿' : '原文';
  return '';
}

function renderCard(item){
  var agent = item.origin === 'agent';
  var isActive = item.id === activeId;
  var detailsOpen = !!expandedEvidence[item.id] || isActive;
  var card = el('article', 'card ' + (agent ? 'agent' : 'user') + (isActive ? ' active' : ''));
  card.dataset.cardId = item.id;

  var top = el('div', 'cardtop');
  var badges = el('div', 'card-badges');
  if (agent) {
    var ab = el('span', 'badge badge-agent');
    ab.append(rsIcon('sparkles', 11), el('span', '', 'Agent 审阅项'));
    badges.append(ab);
    var dispKey = dispositionKey(item);
    badges.append(el('span', 'badge ' + (DISPOSITION_BADGE[dispKey] || 'badge-muted'), documentDisposition(item.id)));
  } else {
    badges.append(el('span', 'badge badge-user', '我的批注'));
  }
  var side = item.location ? sideLabel(item.location.blockId) : '';
  if (side) badges.append(el('span', 'badge badge-warm', side));
  top.append(badges);

  var actions = el('div', 'card-actions');
  if (item.location) {
    var locBtn = button(sectionName(item.section) || '定位正文', function(e){ e.stopPropagation(); activate(item.id, false); }, 'ann-loc-btn');
    locBtn.title = '定位到正文';
    actions.append(locBtn);
  }
  if (!agent) {
    var editBtn = button('', function(e){ e.stopPropagation(); commitComment(item.comment.anchor, item.comment); }, 'icon-btn');
    editBtn.title = '编辑批注'; editBtn.setAttribute('aria-label', '编辑批注'); editBtn.append(rsIcon('edit', 13));
    var delBtn = button('', function(e){ e.stopPropagation(); removeComment(item.id); }, 'icon-btn');
    delBtn.title = '删除批注'; delBtn.setAttribute('aria-label', '删除批注'); delBtn.append(rsIcon('trash', 13));
    actions.append(editBtn, delBtn);
  }
  var expand = button('', function(e){ e.stopPropagation(); toggleCard(item.id); }, 'expand icon-btn');
  expand.append(rsIcon(detailsOpen ? 'chevUp' : 'chevDown', 13));
  expand.setAttribute('aria-expanded', String(detailsOpen));
  expand.title = detailsOpen ? '收起详情' : '展开详情';
  actions.append(expand);
  top.append(actions);
  card.append(top);

  card.addEventListener('click', function(e){
    if (!e.target.closest('button, input, textarea, select, summary, label') && getSelection().isCollapsed) activate(item.id, false);
  });

  if (agent) card.append(el('div', 'card-title', item.title));
  card.append(el('blockquote', detailsOpen ? '' : 'od-clamp-2', item.quote || '（无选文）'));
  if (!agent || item.body !== item.title) card.append(el('p', 'card-body', item.body || '待填写批注正文'));

  if (agent) {
    var decision = STATE.decisions[item.id];
    var dispBar = el('div', 'disp-bar');
    dispBar.setAttribute('role', 'group');
    dispBar.setAttribute('aria-label', 'Agent 审阅项处置');
    ['include', 'exclude', 'revise', 'defer'].forEach(function(value){
      var selected = value === decision.disposition;
      var cls = 'disp-btn' + (value === 'include' ? ' accept' : '') + (selected ? ' selected' : '');
      var choice = button(DISPOSITION_LABEL[value], function(e){
        e.stopPropagation();
        remember();
        decision.disposition = selected ? 'pending' : value;
        save();
        renderCards();
      }, cls);
      choice.dataset.disp = value;
      choice.setAttribute('aria-pressed', String(selected));
      dispBar.append(choice);
    });
    card.append(dispBar);

    if (!detailsOpen && decision.note && decision.note.trim()) {
      card.append(el('div', 'ann-note-preview', '备注：' + decision.note.trim()));
    }

    if (detailsOpen) {
      var box = el('div', 'ann-evidence-box');
      box.append(el('p', '', '理由：' + item.item.recommendation.rationale));
      box.append(el('p', '', '风险：' + item.item.recommendation.risk));
      if (item.item.recommendation.proposed_text) box.append(el('div', 'ann-suggestion', '建议文本：' + item.item.recommendation.proposed_text));
      if (STATE.workspace.adapter === 'paper-humanizer') {
        var metadata = item.item.metadata;
        if (metadata.plan_summary) box.append(el('p', '', '方案摘要：' + metadata.plan_summary));
        if (Array.isArray(metadata.user_constraints) && metadata.user_constraints.length) box.append(el('p', '', '用户约束：' + metadata.user_constraints.join('；')));
        if (Array.isArray(metadata.preservation_constraints) && metadata.preservation_constraints.length) box.append(el('p', '', '保留约束：' + metadata.preservation_constraints.join('；')));
        if (metadata.recommendation) box.append(el('small', '', '方案建议：' + metadata.recommendation));
      }
      if (item.item.source_pointer) box.append(el('small', '', '来源位置：' + item.item.source_pointer));
      if (!item.location) box.append(el('p', 'kind-note', '未在本审阅件的正文中找到确切位置，仍可记录处理意见。'));
      box.append(el('label', '', '给 Agent 的说明'));
      box.append(editArea(decision.note, '给 Agent 的说明', function(value){ decision.note = value; }));
      box.append(el('label', '', '建议修改文本（可选）'));
      box.append(editArea(decision.proposed_text || '', '建议修改文本', function(value){ decision.proposed_text = value || null; }));
      card.append(box);
    }
  }
  return card;
}

function renderCards(){
  var root = $('cards');
  var next = document.createDocumentFragment();
  var items = allItems().sort(function(a, b){
    var ai = a.location ? positions.get(a.location.blockId) : Infinity;
    var bi = b.location ? positions.get(b.location.blockId) : Infinity;
    if (ai !== bi) return ai - bi;
    var as = a.location ? a.location.start : 0;
    var bs = b.location ? b.location.start : 0;
    return as - bs;
  });
  var agentItems = items.filter(function(i){ return i.origin === 'agent'; });
  var userItems = items.filter(function(i){ return i.origin === 'user'; });
  var pendingCount = agentItems.filter(function(i){ return dispositionKey(i) === 'pending'; }).length;

  setText($('toc-agent-count'), 'Agent 审阅项 ' + agentItems.length);
  setText($('toc-user-count'), '我的批注 ' + userItems.length);
  setText($('mnav-ann-label'), '批注 (' + items.length + ')');

  var shown = items.filter(isVisibleItem);
  listed = shown;
  var index = shown.findIndex(function(a){ return a.id === activeId; });
  $('prev').disabled = $('next').disabled = !shown.length;
  setText($('counter'), (index < 0 ? '–' : index + 1) + ' / ' + shown.length);

  var origin = $('origin-filter').value, disposition = $('disposition-filter').value;
  var selectedTab = origin === 'user' ? 'mine' : origin === 'agent' && disposition === 'all' ? 'agent' : disposition === 'pending' && origin === 'all' ? 'pending' : origin === 'all' && disposition === 'all' ? 'all' : null;
  all('[data-tab]').forEach(function(tabBtn){
    var on = tabBtn.dataset.tab === selectedTab;
    tabBtn.classList.toggle('on', on);
    tabBtn.setAttribute('aria-pressed', String(on));
  });
  setText(document.querySelector('[data-tab="all"]'), '全部 (' + items.length + ')');
  setText(document.querySelector('[data-tab="agent"]'), 'Agent 审阅项 (' + agentItems.length + ')');
  setText(document.querySelector('[data-tab="pending"]'), '待处理 (' + pendingCount + ')');
  setText(document.querySelector('[data-tab="mine"]'), '我的批注 (' + userItems.length + ')');
  $('disposition-filter').disabled = origin === 'user';

  var forced = items.some(function(item){ return item.id === forcedId && !isVisibleItem(item); });
  if (forced) shown = items.filter(function(item){ return item.id === forcedId || isVisibleItem(item); });
  $('forced').hidden = !forced;
  setText($('forced'), forced ? '已临时显示所选批注；筛选条件保持不变。' : '');
  setText($('card-count'), '显示 ' + shown.length + ' / ' + items.length + ' 项');
  setText($('rail-count'), String(items.length));

  if (!shown.length) {
    var empty = el('div', 'empty-state');
    var icoWrap = el('div', 'empty-state-icon');
    icoWrap.append(rsIcon(items.length ? 'search' : 'message', 18));
    empty.append(icoWrap);
    if (items.length) {
      empty.append(
        el('div', 'empty-state-title', '没有符合筛选条件的批注'),
        el('div', 'empty-state-desc', '尝试调整来源、处置状态筛选或清空搜索关键词。'),
        button('重置筛选', function(){
          $('search').value = ''; $('search-clear').hidden = true;
          $('origin-filter').value = 'all'; $('disposition-filter').value = 'all';
          forcedId = null;
          renderCards();
        }, 'btn btn-secondary btn-xs'),
      );
    } else {
      empty.append(
        el('div', 'empty-state-title', '当前暂无批注'),
        el('div', 'empty-state-desc', '在左侧稿件中划选任意文字，或悬停段落点击“批注此块”添加我的批注。'),
      );
    }
    root.replaceChildren(empty);
    return;
  }

  groupItems(shown).forEach(function(group){
    var details = document.createElement('details');
    details.className = 'group';
    details.open = group.key === 'unlocated' || collapsedGroups[group.key] !== true;
    details.addEventListener('toggle', function(){ if (details.isConnected) collapsedGroups[group.key] = !details.open; });
    details.append(el('summary', '', group.title + ' · ' + group.items.length));
    group.items.forEach(function(item){ details.append(renderCard(item)); });
    next.append(details);
  });
  root.replaceChildren(next);
}

function renderStatus(){
  if (!STATE) return;
  setText($('snapshot-label'), '冻结快照 ' + STATE.workspace.snapshot_id + ' · 第 ' + STATE.export_revision + ' 次导出');
}

function renderAll(full){
  if (full) { renderPaper(); renderOutline(); }
  updateMarks();
  renderCards();
  renderStatus();
}

function download(data, name){
  var blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 0);
}

function prepareResult(){
  if (!STATE) return null;
  var empty = STATE.comments.find(function(comment){ return !comment.body.trim(); });
  if (empty) { notify('请先填写每条批注的正文，再提交或下载。'); activate(empty.comment_id, true); return null; }
  var result;
  try {
    result = buildResult(STATE.workspace, Object.assign({}, STATE, { export_revision: STATE.export_revision + 1 }), new Date().toISOString());
    validateResultAgainstWorkspace(result, STATE.workspace);
  } catch (error) { notify('结果未通过校验：' + error.message); return null; }
  return result;
}

function acceptResult(result){
  STATE.export_revision = result.export_revision;
  save();
  renderStatus();
  updateDraftIndicator(true);
}

function downloadResult(){
  var result = prepareResult();
  if (!result) return;
  download(result, STATE.workspace.workspace_id + '-review-result-r' + result.export_revision + '.json');
  acceptResult(result);
  notify('已发起备用下载（第 ' + result.export_revision + ' 次）；无法确认文件是否已保存。');
}

async function submitResult(){
  if (!sessionBridge || submitting) return;
  var result = retryResult || prepareResult();
  if (!result) return;
  retryResult = result;
  submitting = true;
  $('export').disabled = $('download').disabled = true;
  $('export').lastElementChild.textContent = '提交中…';
  try {
    var receipt = await sessionBridge.submit(result);
    if (!receipt || typeof receipt.result_path !== 'string' || !receipt.result_path) throw new Error('审阅服务未返回保存路径。');
    acceptResult(result);
    lastSubmittedPath = receipt.result_path;
    setText($('submit-banner-title'), '审阅结果已提交（修订号 #' + result.export_revision + '）');
    setText($('submit-banner-path'), receipt.result_path);
    $('submit-banner').hidden = false;
    notify('已提交完整结果（第 ' + result.export_revision + ' 次）；结果文件：' + receipt.result_path);
  } catch (error) {
    notify('提交失败，草稿仍保留；可重试。' + (error && error.message ? ' ' + error.message : ''));
  } finally {
    submitting = false;
    $('download').disabled = !STATE;
    $('export').disabled = !sessionBridge;
    $('export').lastElementChild.textContent = '提交审阅结果';
  }
}

function toggleOverlapOnOutsideClick(event){
  if (!event.target.closest('#overlap-menu, mark, .obj')) $('overlap-menu').hidden = true;
  if (pending && !event.target.closest('#selection-action, [data-text-target]')) clearPending();
}

function handleHotkeys(event){
  if (document.querySelector('dialog[open]:not(#composer)')) return;
  if (event.key === 'Escape') {
    if (composer.open) { closeComposer(true); return; }
    if (narrow.matches) panes(false, false);
    if (pending && getSelection()) getSelection().removeAllRanges();
    clearPending();
    $('overlap-menu').hidden = true;
    return;
  }
  if (composer.open) return;
  if (!event.target.matches('input, textarea, select') && STATE) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); $(event.shiftKey ? 'redo' : 'undo').click(); return; }
    if (!event.ctrlKey && !event.metaKey && (event.key === 'j' || event.key === 'k')) step(event.key === 'j' ? 1 : -1);
  }
  if ((event.key !== 'c' && event.key !== 'C') || event.metaKey || event.ctrlKey || event.altKey) return;
  var target = event.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
  var wrap = target && target.closest ? target.closest('[data-block-wrap]') : null;
  if (!wrap) return;
  event.preventDefault();
  addWhole(wrap.dataset.blockId);
}

$('file').addEventListener('change', async function(event){
  var file = event.target.files && event.target.files[0];
  if (!file) return;
  var raw;
  try { raw = JSON.parse(await file.text()); }
  catch (_) { event.target.value = ''; notify('无法读取该文件：不是有效的 JSON。'); return; }
  event.target.value = '';
  importWorkspace(raw);
});

$('paper').addEventListener('mouseup', function(event){ if (!event.target.closest('button')) captureSelection(); });
$('paper').addEventListener('keyup', function(event){ if (event.shiftKey && event.key.indexOf('Arrow') === 0) captureSelection(); });
sc.addEventListener('scroll', function(){ updateCurrentSection(); if (anchorDraft) positionRangeHandles(); }, { passive: true });
window.addEventListener('resize', function(){ if (anchorDraft) positionRangeHandles(); });
$('selection-action').addEventListener('pointerdown', function(event){ event.preventDefault(); });
$('selection-action').addEventListener('blur', function(){
  var selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) clearPending();
});
$('selection-action').addEventListener('click', function(){ if (pending) addText(pending.blockId, pending.start, pending.end); });
$('search').addEventListener('input', function(){ $('search-clear').hidden = !$('search').value; forcedId = null; renderCards(); });
click('search-clear', function(){ $('search').value = ''; $('search-clear').hidden = true; forcedId = null; renderCards(); });
$('origin-filter').addEventListener('change', function(){ forcedId = null; renderCards(); });
$('disposition-filter').addEventListener('change', function(){ forcedId = null; renderCards(); });
$('overall').addEventListener('input', function(){
  if (!STATE) return;
  STATE.overall_note = $('overall').value;
  $('overall-dot').hidden = !STATE.overall_note.trim();
  save();
});
$('clear').addEventListener('click', function(){
  if (!STATE || !window.confirm('清除当前工作区在本浏览器中的全部草稿？已导出的文件不受影响。')) return;
  clearTimeout(saveTimer);
  clearTimeout(editorSaveTimer);
  saveTimer = null;
  if (composer.open) closeComposer(false, false);
  restoredEditor = null;
  draftDirty = false;
  undos.length = redos.length = 0; historyButtons();
  retryResult = null;
  $('info').close();
  storageRemove(storageKey());
  loadDraft();
  $('overall').value = STATE.overall_note;
  $('overall-dot').hidden = !STATE.overall_note.trim();
  activeId = null; forcedId = null;
  renderAll(false);
  notify('本地草稿已清除。');
});
click('download', downloadResult);
click('export', submitResult);
click('legacy-close', function(){ $('legacy-dialog').close(); });
document.addEventListener('keydown', handleHotkeys);
document.addEventListener('click', toggleOverlapOnOutsideClick);
document.addEventListener('selectionchange', function(){
  var selection = getSelection();
  if (narrow.matches && selection && !selection.isCollapsed && paper.contains(selection.anchorNode) && (!composer.open || anchorDraft && anchorDraft.reselecting)) captureSelection();
  if ((!selection || selection.isCollapsed || selection.rangeCount === 0) && document.activeElement !== $('selection-action')) clearPending();
});

if (sessionBridge) {
  var fileLabel = document.querySelector('label[for="file"]');
  if (fileLabel) fileLabel.hidden = true;
  importWorkspace(sessionBridge.workspace);
}
