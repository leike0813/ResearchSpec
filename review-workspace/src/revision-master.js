(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // Hydrate header icons & 6-theme switcher before parsing snapshot
  $('brandSlot').prepend(rsBrandMark());
  $('identity-pill').prepend(rsIcon('lock', 12));
  $('download').prepend(rsIcon('download', 14));
  $('export').prepend(rsIcon('send', 14));
  $('storage-banner-icon').append(rsIcon('alert', 15));
  $('submit-banner-icon').append(rsIcon('checkCircle', 15));
  $('copy-path-btn').prepend(rsIcon('copy', 12));
  $('close-submit-banner').append(rsIcon('x', 14));
  $('rm-search-ico').append(rsIcon('search', 14));
  $('search-clear').append(rsIcon('x', 13));
  $('focus-request').prepend(rsIcon('target', 13));
  $('rm-mnav-list-ico').append(rsIcon('toc', 17));
  $('rm-mnav-main-ico').append(rsIcon('book', 17));
  $('rm-mnav-right-ico').append(rsIcon('checkCircle', 17));
  rsInitThemeSwitcher($('themeMount'));

  const sessionBridge = window.researchspecReviewSession || null;
  let w;
  try { w = JSON.parse($('revision-master-data').textContent); }
  catch { $('message').textContent = '请打开 Agent 已准备好的审阅 HTML。'; $('export').disabled = true; return; }
  if (w.schema_version !== 'revision-master-review-workspace.v1') {
    $('message').textContent = '审阅件格式无法识别。';
    $('export').disabled = true;
    return;
  }

  $('download').disabled = false;
  $('export').disabled = !sessionBridge;
  $('export').hidden = !sessionBridge;
  if (!sessionBridge) {
    $('download').classList.remove('btn-secondary');
    $('download').classList.add('btn-primary');
  }
  $('session-status').textContent = sessionBridge ? (location.hostname === '127.0.0.1' ? '本机会话' : '局域网会话') : '离线审阅';

  const b = w.business;
  const stageNames = { coverage: '意见覆盖', board: '整体工作板', strategy: '当前策略', round: '本轮改稿与回复' };
  const stateNames = { todo: '待处理', blocked: '阻断', ready: '可审阅', in_progress: '处理中', done: '完成', yes: '是', no: '否', high: '高', medium: '中', low: '低', covered: '已覆盖', uncovered: '未覆盖', primary: '主要', supporting: '支持', duplicate_filtered: '重复来源', completed: '完成', draft: '草案', pending: '待处理', conflict: '需核对', accepted: '已接收' };
  const dispLabels = { include: '认可', adjust: '需调整', defer: '暂缓', exclude: '不采用' };
  const labels = { comment_id: '意见', thread_id: '原始条目', reviewer_id: '审稿人', canonical_summary: '意见摘要', required_action: '所需行动', original_text: '原文', normalized_summary: '整理摘要', source_type: '来源类型', source_document_id: '原始文档', source_kind: '文档类型', source_label: '来源', source_path: '源文件', span_role: '来源作用', start_offset: '原文起点', end_offset: '原文终点', span_text: '原文片段', excerpt_text: '引文', note: '说明', coverage_status: '覆盖状态', segment_text: '覆盖片段', status: '状态', priority: '优先级', evidence_gap: '证据缺口', user_confirmation_needed: '需要用户确认', next_action: '下一步', target_location: '稿件位置', location_role: '位置作用', manuscript_claim_or_section: '论点或章节', existing_evidence: '现有证据', gap_summary: '缺口', dependency_comment_id: '依赖意见', proposed_stance: '拟定立场', stance_rationale: '立场理由', manuscript_change: '稿件修改', expected_response_letter_effect: '回复预期', required_material: '所需材料', available_now: '当前可用', gap_note: '缺口说明', message: '待核对事项', category: '类别', content_text: '候选措辞', rationale: '理由', target_scope_note: '适用范围', draft_text: '回复草案', request_summary: '补材建议', request_recommendation: '接收建议', round_id: '轮次', file_path: '材料文件', concern_summary: '材料事项', decision: '接收判断', decision_rationale: '判断理由', planned_usage_note: '使用计划', manuscript_execution_items_done: '稿件草案完成', response_draft_done: '回复完成', evidence_gap_closed: '证据缺口关闭', user_strategy_confirmed: '内部策略确认', one_to_one_link_checked: '对应已核对', export_ready: '导出就绪', plan_action_id: '计划行动', execution_category: '行动类别', title: '行动', objective: '目标', suggested_change: '修改建议', evidence_requirement: '证据要求', depends_on_plan_action_id: '依赖行动', log_id: '修改日志', operator_role: '执行者', summary: '摘要', change_note: '修改说明', response_note: '回复说明', created_at: '记录时间', target_file: '目标文件', target_locator: '位置', change_type: '修改类型', change_summary: '修改摘要', evidence_source: '证据来源', expected_response_use: '回复用途', relative_path: '文件', change_kind: '文件变化', diff_excerpt: '变化摘要', before_excerpt: '修改前', after_excerpt: '修改后', snapshot_sha256: '冻结文件标识', last_audited_sha256: '已核对文件标识', current_sha256: '当前文件标识', last_log_id: '最近日志', variant_label: '措辞版本', variant_text: '候选措辞', response_resolution_kind: '回复方式', original_comment: '原始意见', modification_scope: '修改范围', key_revision_excerpt: '修改引文', response_explanation: '回复解释', latex_excerpt: 'LaTeX 引文', latex_response_text: 'LaTeX 回复', artifact_name: '交付件', artifact_status: '记录状态', output_path: '交付路径', profile_target: '风格对象', profile_summary: '风格摘要', anti_ai_focus: '措辞关注点', rule_type: '规则类别', rule_text: '规则', main_entry: '稿件入口', project_shape: '稿件结构', high_risk_areas: '高风险范围', section_title: '章节', purpose_in_manuscript: '章节用途', key_files_or_locations: '文件位置', core_claim: '主要论点', main_evidence: '主要证据', supporting_section_ids: '支持章节', risk_level: '风险', link_note: '关联说明', response_role: '回复作用', patch_set_id: '交付修改组', artifact_kind: '交付类型', source_root: '原稿目录', output_root: '交付目录', operation: '操作', anchor_text: '定位引文', marked_text: '标记稿', clean_text: '净稿', notes: '说明' };
  const categories = ['dispositions', 'annotations', 'confirmations', 'seen', 'focus_requests', 'overall_note'];
  const categoryNames = { dispositions: '处置与请求', annotations: '独立批注', confirmations: '内部确认', seen: '本轮已看完', focus_requests: '切换焦点请求', overall_note: '整体说明' };

  const id = () => sessionBridge?.uuid() ?? (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'rm-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  const empty = () => Object.fromEntries(categories.map((key) => [key, []]));
  const storageKey = `revision-master:${w.workspace_id}:${w.snapshot_id}`;
  let draft = { draft_id: id(), export_revision: 0, feedback: empty() };
  let stage = w.context.stage;
  let retryResult = null;
  let lastSubmittedPath = '';
  let leftTab = 'comments';
  let tier2Tab = 'notes';
  let confirmCheckState = {};
  let selected = w.context.active_comment_id ? `comment:${w.context.active_comment_id}` : (b.atomic_comments[0] ? `comment:${b.atomic_comments[0].comment_id}` : 'scope:coverage');
  let atomListOpen = false;
  const rows = (table, field, value) => (b[table] || []).filter((row) => row[field] === value);
  let selectedThread = b.raw_thread_atomic_links.find((row) => selected === 'comment:' + row.comment_id)?.thread_id || b.raw_review_threads[0]?.thread_id || null;
  let reading = { mode: 'related', document_id: null, start: 0 };
  let selectionAnchor = null;
  let coverageDocumentId = null;

  const docs = new Map(w.documents.map((doc) => [doc.document_id, doc]));
  const blocks = new Map(w.documents.flatMap((doc) => doc.blocks.map((block) => [block.id, block])));
  const scopes = new Map(w.scopes.map((scope) => [scope.scope_id, scope]));
  const comments = new Map(b.atomic_comments.map((row) => [row.comment_id, row]));
  const threads = new Map(b.raw_review_threads.map((row) => [row.thread_id, row]));

  const name = (value) => stateNames[value] || String(value ?? '未知');
  const el = (tag, text, className) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; };
  const button = (text, fn, className) => { const node = el('button', text, className || 'btn btn-surface btn-xs'); node.type = 'button'; node.addEventListener('click', fn); return node; };
  const tell = (text) => { $('message').textContent = text; };
  const clearSelection = () => { selectionAnchor = null; $('selection-tools').hidden = true; };

  function showStorageWarning(msg) {
    $('storage-status').textContent = msg;
    $('storage-banner').hidden = false;
    $('draft-indicator').classList.add('is-warn');
    $('session-status').textContent = '仅内存暂存';
  }

  function validEntry(entry) {
    const scope = scopes.get(entry.scope_id);
    return typeof entry.feedback_id === 'string' && typeof entry.note === 'string' && scope && (entry.target_id === `scope:${scope.scope_id}` || scope.target_ids.includes(entry.target_id));
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && typeof saved.draft_id === 'string' && Number.isInteger(saved.export_revision) && saved.export_revision >= 0 && categories.every((cat) => Array.isArray(saved.feedback?.[cat]))) {
      const ids = categories.flatMap((cat) => saved.feedback[cat].map((entry) => entry.feedback_id));
      if (new Set(ids).size === ids.length && categories.every((cat) => saved.feedback[cat].every((entry) => validEntry(entry)))) draft = saved;
      else tell('保存的草稿无法核对，已打开原始候选。');
    }
  } catch {
    showStorageWarning('当前浏览器存储不可用，修订反馈与范围确认草稿仅暂存于内存；仍可直接提交或下载备用结果。');
  }

  function currentScope() { return scopes.get(stage === 'strategy' ? `strategy:${w.context.active_comment_id}` : stage) || scopes.get('board'); }
  function scopeForStage(stageId) { return scopes.get(stageId === 'strategy' ? `strategy:${w.context.active_comment_id}` : stageId) || null; }
  function targetScope(target) {
    const current = currentScope();
    if (current.target_ids.includes(target) || target === `scope:${current.scope_id}`) return current;
    return w.scopes.find((scope) => scope.kind !== 'strategy' && scope.target_ids.includes(target)) || current;
  }
  function targetForFeedback() { return $('target').value || `scope:${currentScope().scope_id}`; }
  function makeEntry(target, note) {
    const scope = targetScope(target);
    return { feedback_id: id(), scope_id: scope.scope_id, target_id: scope.target_ids.includes(target) ? target : `scope:${scope.scope_id}`, note };
  }
  function commentBlocked(cid) {
    const state = rows('atomic_comment_state', 'comment_id', cid)[0];
    return state?.status === 'blocked' || state?.evidence_gap === 'yes' || rows('comment_blockers', 'comment_id', cid).length > 0 || rows('strategy_card_evidence_items', 'comment_id', cid).some((row) => row.available_now === 'no');
  }
  function commentUnlocated(cid) {
    return w.locations.filter((row) => row.comment_id === cid).length === 0;
  }
  function activeBlocked() {
    const active = w.context.active_comment_id;
    return !active || !comments.has(active) || !rows('strategy_cards', 'comment_id', active).length || commentBlocked(active);
  }
  function confirmationBlocked(scope) {
    if (scope.baseline.unresolved?.length) return true;
    if (scope.kind === 'strategy' && activeBlocked()) return true;
    const targets = new Set([...scope.target_ids, ...(scope.kind === 'strategy' ? scope.baseline.tables.atomic_comments || [] : []).map((row) => `comment:${row.comment_id}`)]);
    const overlaps = (row) => {
      if (row.target_id.startsWith('comment:')) return targets.has(row.target_id);
      if (row.target_id.startsWith('relation:')) return targets.has(`comment:${row.target_id.split(':').at(-1)}`) || targets.has(`thread:${row.target_id.split(':')[1]}`) || targets.has(row.target_id);
      if (row.target_id.startsWith('thread:')) return targets.has(row.target_id) || b.raw_thread_atomic_links.some((edge) => `thread:${edge.thread_id}` === row.target_id && targets.has(`comment:${edge.comment_id}`));
      return row.scope_id === scope.scope_id || scopes.get(row.scope_id)?.target_ids.some((target) => targets.has(target));
    };
    return draft.feedback.dispositions.some((row) => overlaps(row) && (row.action === 'adjust' || row.action === 'defer' || row.note.trim())) || draft.feedback.annotations.some(overlaps) || draft.feedback.overall_note.some((row) => overlaps(row) && row.note.trim());
  }
  function removeBlockedConfirmations() {
    draft.feedback.confirmations = draft.feedback.confirmations.filter((row) => {
      const scope = scopes.get(row.scope_id);
      return scope && !confirmationBlocked(scope);
    });
  }
  function save() {
    retryResult = null;
    removeBlockedConfirmations();
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
      $('storage-banner').hidden = true;
      $('draft-indicator').classList.remove('is-warn');
      $('session-status').textContent = draft.export_revision > 0 ? `已提交 #${draft.export_revision} · 草稿可继续编辑` : (sessionBridge ? (location.hostname === '127.0.0.1' ? '本机会话' : '局域网会话') : '草稿已存本机浏览器');
    } catch {
      showStorageWarning('草稿未能保存到浏览器；请导出当前反馈以保留。');
    }
    renderStages();
    renderSummary();
    renderObjects();
    renderTriStates();
    renderFeedback();
    renderConfirm();
  }
  function put(category, newEntry) {
    const prior = draft.feedback[category].find((row) => row.scope_id === newEntry.scope_id && row.target_id === newEntry.target_id);
    if (prior) Object.assign(prior, newEntry, { feedback_id: prior.feedback_id });
    else draft.feedback[category].push(newEntry);
    save();
  }

  const shortComment = (cid) => { const row = comments.get(cid); return row ? 'A-' + String(row.comment_order).padStart(2, '0') : (cid || '未知'); };
  const shortThread = (tid) => {
    const row = threads.get(tid);
    const reviewer = row?.reviewer_id || '';
    const n = reviewer.match(/(?:reviewer|R|审稿人)[_ -]?(\d+)/i)?.[1];
    return row ? (n ? 'R' + n : /editor|编辑/i.test(reviewer) ? 'ED' : reviewer) + '-' + String(row.thread_order).padStart(2, '0') : (tid || '未知');
  };
  function targetLabel(target) {
    if (target.startsWith('comment:')) { const cid = target.slice(8); return `${shortComment(cid)} · ${comments.get(cid)?.canonical_summary || '意见'}`; }
    if (target.startsWith('thread:')) { const row = threads.get(target.slice(7)); return `${shortThread(target.slice(7))} · ${row?.normalized_summary || '原始意见'}`; }
    if (target.startsWith('relation:')) return `关联 ${shortThread(target.split(':')[1])} → ${shortComment(target.split(':').slice(2).join(':'))}`;
    if (target.startsWith('document:')) return docs.get(target.slice(9))?.title || target;
    return `${stageNames[scopes.get(target.slice(6))?.kind] || '本次'}整体范围`;
  }
  function selectedComments() {
    return selected.startsWith('comment:') ? [selected.slice(8)] : selectedThread ? rows('raw_thread_atomic_links', 'thread_id', selectedThread).map((row) => row.comment_id) : [];
  }

  // Mobile drawer state
  const narrow = matchMedia('(max-width:768px)');
  let mobileDrawer = null;
  function applyMobileDrawers() {
    const isNarrow = narrow.matches;
    $('rm-left').hidden = isNarrow && mobileDrawer !== 'list';
    $('rm-right').hidden = isNarrow && mobileDrawer !== 'right';
    $('rm-mask').hidden = !isNarrow || !mobileDrawer;
    $('rm-mnav-list').setAttribute('aria-current', String(mobileDrawer === 'list'));
    $('rm-mnav-main').setAttribute('aria-current', String(!mobileDrawer));
    $('rm-mnav-right').setAttribute('aria-current', String(mobileDrawer === 'right'));
  }
  narrow.addEventListener('change', () => { if (!narrow.matches) mobileDrawer = null; applyMobileDrawers(); });
  $('rm-mask').addEventListener('click', () => { mobileDrawer = null; applyMobileDrawers(); });
  $('rm-mnav-list').addEventListener('click', () => { mobileDrawer = mobileDrawer === 'list' ? null : 'list'; applyMobileDrawers(); });
  $('rm-mnav-main').addEventListener('click', () => { mobileDrawer = null; applyMobileDrawers(); });
  $('rm-mnav-right').addEventListener('click', () => { mobileDrawer = mobileDrawer === 'right' ? null : 'right'; applyMobileDrawers(); });

  // Left rail segmented tabs & Tier 2 mini-tabs
  function setLeftTab(next) {
    leftTab = next;
    $('tab-comments').classList.toggle('on', next === 'comments');
    $('tab-comments').setAttribute('aria-pressed', String(next === 'comments'));
    $('tab-documents').classList.toggle('on', next === 'documents');
    $('tab-documents').setAttribute('aria-pressed', String(next === 'documents'));
    $('left-filter-box').hidden = next !== 'comments';
    $('objects').hidden = next !== 'comments';
    $('documents').hidden = next !== 'documents';
  }
  $('tab-comments').addEventListener('click', () => setLeftTab('comments'));
  $('tab-documents').addEventListener('click', () => setLeftTab('documents'));

  function setTier2Tab(next) {
    tier2Tab = next;
    ['notes', 'overall', 'recorded'].forEach((idKey) => {
      $('tier2-tab-' + idKey).setAttribute('aria-selected', String(next === idKey));
      $('tier2-' + idKey).hidden = next !== idKey;
    });
  }
  ['notes', 'overall', 'recorded'].forEach((idKey) => {
    $('tier2-tab-' + idKey).addEventListener('click', () => setTier2Tab(idKey));
  });

  function go(target) {
    if (target.startsWith('thread:')) {
      selectedThread = target.slice(7);
      const related = rows('raw_thread_atomic_links', 'thread_id', selectedThread);
      if (!related.some((row) => selected === 'comment:' + row.comment_id)) selected = related[0] ? 'comment:' + related[0].comment_id : target;
    } else {
      selected = target;
      if (target.startsWith('comment:') && !rows('raw_thread_atomic_links', 'comment_id', target.slice(8)).some((row) => row.thread_id === selectedThread)) {
        selectedThread = rows('raw_thread_atomic_links', 'comment_id', target.slice(8))[0]?.thread_id || null;
      }
    }
    reading.mode = 'related';
    selectionAnchor = null;
    if (narrow.matches) { mobileDrawer = null; applyMobileDrawers(); }
    renderSummary();
    renderObjects();
    renderCandidate();
    renderReading();
    renderTarget();
    $('object-heading').focus();
  }
  function link(target, label, cls) { return button(label ?? targetLabel(target), () => go(target), cls); }

  function details(title, parent) {
    const node = el('details', undefined, 'rm-details');
    node.append(el('summary', title));
    parent.append(node);
    return node;
  }
  function fields(data, keys, parent) {
    const list = el('dl', undefined, 'kv');
    for (const field of keys) list.append(el('dt', labels[field] || field), el('dd', name(data?.[field] ?? '暂无记录')));
    parent.append(list);
  }
  function metrics(values, parent) {
    const grid = el('div', undefined, 'metric-grid');
    for (const [value, label] of values) {
      const item = el('div', undefined, 'metric');
      item.append(el('b', String(value)), el('span', label));
      grid.append(item);
    }
    parent.append(grid);
  }
  function table(title, data, parent) {
    if (!data.length) return;
    const section = details(`${title} · ${data.length}`, parent);
    const wrap = el('div', undefined, 'table-wrap');
    const t = el('table');
    const fieldKeys = [...new Set(data.flatMap((row) => Object.keys(row)))].filter((field) => !/(?:_order|_sha256)$/.test(field));
    const head = el('tr');
    fieldKeys.forEach((field) => head.append(el('th', labels[field] || field)));
    t.append(head);
    data.forEach((row) => {
      const tr = el('tr');
      fieldKeys.forEach((field) => {
        const td = el('td');
        if (field === 'comment_id' || field === 'dependency_comment_id') {
          if (row[field]) td.append(link(`comment:${row[field]}`, String(row[field]))); else td.textContent = '无';
        } else if (field === 'thread_id' && row[field]) {
          td.append(link(`thread:${row[field]}`, String(row[field])));
        } else {
          td.textContent = name(row[field]);
        }
        tr.append(td);
      });
      t.append(tr);
    });
    wrap.append(t);
    section.append(wrap);
  }
  function infoCard(title, value, parent) {
    const card = el('div', undefined, 'rm-sub-card');
    card.append(el('h3', title), el('div', value || '暂无记录', 'field-note'));
    parent.append(card);
  }

  function fillFilters() {
    for (const value of [...new Set(b.raw_review_threads.map((row) => row.reviewer_id))]) {
      const option = el('option', value); option.value = value; $('reviewer').append(option);
    }
    for (const value of [...new Set(b.atomic_comment_state.map((row) => row.status))]) {
      const option = el('option', name(value)); option.value = value; $('status').append(option);
    }
  }

  function renderSummary() {
    const cid = selectedComments()[0];
    const scope = currentScope();
    const blockedCount = b.atomic_comments.filter((c) => commentBlocked(c.comment_id)).length;
    const unlocatedCount = b.atomic_comments.filter((c) => commentUnlocated(c.comment_id)).length;
    const totalUnresolved = w.unresolved.length + blockedCount + unlocatedCount;
    $('scope-description').textContent = `${stageNames[stage]} · ${selectedThread ? shortThread(selectedThread) + ' → ' : ''}${cid ? shortComment(cid) : '整体范围'}`;
    $('sum-scope').textContent = stage === 'round' ? '本轮仅记录已读标记与反馈，不含阶段确认' : `显式绑定完整${stageNames[scope.kind]}候选（${scope.target_ids.length} 项）`;
    const unresolvedEl = $('sum-unresolved');
    if (stage === 'round') {
      const seen = draft.feedback.seen.some((row) => row.scope_id === 'round');
      unresolvedEl.textContent = `${seen ? '已标记本轮看完' : '尚未标记本轮看完'} · 待核对 ${w.unresolved.length} 项`;
      unresolvedEl.classList.toggle('is-warn', w.unresolved.length > 0);
    } else {
      unresolvedEl.textContent = totalUnresolved > 0 ? `阻断 ${blockedCount} · 未定位 ${unlocatedCount} · 其他待决 ${w.unresolved.length}` : '当前无阻断或未定位项';
      unresolvedEl.classList.toggle('is-warn', totalUnresolved > 0);
    }
    $('sum-next').textContent = w.next_step || '交回助手核对后继续。';
  }

  function renderAlerts(cid) {
    const box = $('rm-alerts');
    box.replaceChildren();
    if (!cid) return;
    const blockers = rows('comment_blockers', 'comment_id', cid);
    const missingEvidence = rows('strategy_card_evidence_items', 'comment_id', cid).filter((row) => row.available_now === 'no');
    if (blockers.length || missingEvidence.length) {
      const alert = el('div', undefined, 'rm-alert-box is-danger');
      alert.setAttribute('role', 'alert');
      const body = el('div');
      const detail = blockers.map((row) => row.message).concat(missingEvidence.map((row) => `缺少材料：${row.required_material}${row.gap_note ? '（' + row.gap_note + '）' : ''}`)).join('；');
      body.append(el('strong', '补材阻断（不得自动确认或进入改稿）：'), document.createTextNode(detail));
      alert.append(rsIcon('alert', 16), body);
      box.append(alert);
    }
    if (commentUnlocated(cid)) {
      const alert = el('div', undefined, 'rm-alert-box is-warn');
      alert.setAttribute('role', 'alert');
      const body = el('div');
      body.append(el('strong', '未定位意见（系统未编造原文位置）：'), document.createTextNode('该意见尚无可靠稿件定位，请通过左侧“冻结文档目录”核对全文并交回 Agent。'));
      alert.append(rsIcon('pinOff', 16), body);
      box.append(alert);
    }
  }

  function makeChoiceCard(target, title, summaryText, extraBadges) {
    const node = link(target, '', 'rm-comment-item');
    const isCurrent = target === selected || target === 'thread:' + selectedThread;
    node.setAttribute('aria-pressed', String(isCurrent));
    node.setAttribute('aria-current', String(isCurrent));
    const top = el('div', undefined, 'rm-comment-top');
    top.append(el('span', title, 'rm-comment-id'));
    if (draft.feedback.focus_requests.some((row) => row.target_id === target)) {
      top.append(el('span', '请求焦点', 'badge badge-agent'));
    }
    node.append(top, el('span', summaryText, 'rm-comment-title od-clamp-2'));
    if (extraBadges && extraBadges.length) {
      const strip = el('div', undefined, 'rm-tri-states');
      extraBadges.forEach((bEl) => strip.append(bEl));
      node.append(strip);
    }
    return node;
  }

  function commentBadges(cid) {
    const list = [];
    const state = rows('atomic_comment_state', 'comment_id', cid)[0];
    if (commentBlocked(cid)) list.push(el('span', 'Agent：补材阻断', 'badge badge-danger'));
    else if (commentUnlocated(cid)) list.push(el('span', 'Agent：未定位', 'badge badge-warn'));
    else list.push(el('span', 'Agent：' + name(state?.status ?? '未知'), 'badge badge-warm'));
    const disp = draft.feedback.dispositions.find((row) => row.target_id === 'comment:' + cid);
    list.push(el('span', disp ? '草稿：' + (dispLabels[disp.action] || disp.action) : '草稿：未处置', 'badge ' + (disp ? 'badge-agent' : 'badge-muted')));
    return list;
  }

  function renderObjects() {
    const list = $('objects');
    list.replaceChildren();
    const q = $('search').value.toLowerCase();
    const reviewer = $('reviewer').value;
    const status = $('status').value;
    const visible = (row) => {
      const related = rows('raw_thread_atomic_links', 'comment_id', row.comment_id).map((edge) => threads.get(edge.thread_id));
      const state = rows('atomic_comment_state', 'comment_id', row.comment_id)[0];
      return (!q || [shortComment(row.comment_id), row.comment_id, row.canonical_summary, row.required_action, ...related.map((thread) => thread?.original_text || '')].join(' ').toLowerCase().includes(q)) &&
        (!reviewer || related.some((thread) => thread?.reviewer_id === reviewer)) &&
        (!status || state?.status === status);
    };
    const matching = b.atomic_comments.filter(visible);
    const ids = new Set(matching.map((row) => row.comment_id));
    $('tab-comments').textContent = `审稿意见 (${b.raw_review_threads.length})`;
    $('tab-documents').textContent = `冻结文档目录 (${w.documents.length})`;

    let lastReviewer = null;
    for (const thread of b.raw_review_threads) {
      const linkedAtoms = rows('raw_thread_atomic_links', 'thread_id', thread.thread_id);
      if ((reviewer && reviewer !== thread.reviewer_id) ||
        (status && !linkedAtoms.some((row) => ids.has(row.comment_id))) ||
        (q && ![shortThread(thread.thread_id), thread.original_text, thread.normalized_summary].join(' ').toLowerCase().includes(q) && !linkedAtoms.some((row) => ids.has(row.comment_id)))) continue;
      if (lastReviewer !== thread.reviewer_id) {
        list.append(el('div', thread.reviewer_id.replace(/reviewer[_ ]?(\d+)/i, '审稿人 $1').replace(/editor/i, '编辑'), 'group-label'));
        lastReviewer = thread.reviewer_id;
      }
      const primaryCid = linkedAtoms[0]?.comment_id;
      list.append(makeChoiceCard('thread:' + thread.thread_id, shortThread(thread.thread_id), thread.normalized_summary, primaryCid ? commentBadges(primaryCid) : []));
    }

    const atomBox = el('details', undefined, 'rm-atom-disclosure');
    atomBox.open = atomListOpen;
    atomBox.append(el('summary', '全部 ' + b.atomic_comments.length + ' 项修订事项'));
    atomBox.addEventListener('toggle', () => { atomListOpen = atomBox.open; });
    for (const row of matching) atomBox.append(makeChoiceCard('comment:' + row.comment_id, shortComment(row.comment_id), row.canonical_summary, commentBadges(row.comment_id)));
    list.append(atomBox);

    if (!matching.length) {
      const emptyBox = el('div', undefined, 'empty-state');
      emptyBox.append(el('div', '没有匹配修订事项', 'empty-state-title'), el('div', '已有反馈保留在草稿中，完整确认范围不受筛选影响。', 'empty-state-desc'));
      list.append(emptyBox);
    }
  }

  function openLocation(location) {
    const doc = docs.get(location.document_id);
    const index = doc.blocks.findIndex((block) => block.id === location.block_id);
    const range = sectionRanges(doc).find((row) => index >= row.start && index < row.end);
    reading = { mode: 'document', document_id: doc.document_id, start: range?.start || 0 };
    $('reading-panel').open = true;
    renderReading();
    rsScrollIntoContainer($('rmCenterScroll'), $('reading-panel'), { block: 'start', behavior: 'smooth' });
  }

  function renderTrace() {
    const parent = $('trace');
    parent.replaceChildren();
    const cid = selectedComments()[0];
    const item = comments.get(cid);
    const source = threads.get(selectedThread);
    if (source) {
      parent.append(el('strong', shortThread(source.thread_id) + ' · ' + source.normalized_summary));
      const excerpts = b.atomic_comment_source_spans.filter((row) => row.comment_id === cid && row.thread_id === source.thread_id);
      parent.append(el('div', excerpts.map((row) => row.excerpt_text).join('\n') || source.original_text, 'rm-quote-block'));
      details('查看这条意见全文', parent).append(el('div', source.original_text, 'rm-quote-block'));
      parent.append(el('p', '对应的修订事项', 'muted-text'));
      const choices = el('div', undefined, 'trace-choices');
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', '对应的修订事项');
      for (const edge of rows('raw_thread_atomic_links', 'thread_id', source.thread_id)) {
        const node = link('comment:' + edge.comment_id, '', 'trace-choice-btn');
        node.setAttribute('aria-pressed', String(cid === edge.comment_id));
        node.append(el('span', shortComment(edge.comment_id), 'trace-choice-id'), el('span', comments.get(edge.comment_id)?.canonical_summary));
        choices.append(node);
      }
      parent.append(choices);
    }
    if (item) {
      const box = el('div', undefined, 'rm-sub-card');
      box.append(el('h4', '这项修订需要完成'), el('p', item.required_action));
      const origins = el('div', undefined, 'actions-row');
      for (const edge of rows('raw_thread_atomic_links', 'comment_id', cid)) origins.append(link('thread:' + edge.thread_id, shortThread(edge.thread_id)));
      box.append(el('p', '关联原始意见', 'muted-text'), origins);
      parent.append(box);
      for (const location of rows('atomic_comment_target_locations', 'comment_id', cid)) {
        const card = el('div', undefined, 'rm-sub-card');
        card.append(el('strong', '稿件位置：' + location.target_location));
        const loc = w.locations.find((row) => row.comment_id === cid && row.label === location.target_location && docs.get(row.document_id)?.role !== 'after') || w.locations.find((row) => row.comment_id === cid && docs.get(row.document_id)?.role !== 'after');
        if (loc) {
          const block = blocks.get(loc.block_id);
          const body = details('查看原稿段落', card);
          body.append(el('div', block.text.slice(loc.start, loc.end), 'rm-quote-block'), button('打开所在章节', () => openLocation(loc)));
        } else {
          card.append(el('p', '暂无可靠定位，可从冻结文档目录核对。', 'muted-text'));
        }
        parent.append(card);
      }
      if (!rows('atomic_comment_target_locations', 'comment_id', cid).length) parent.append(el('p', '稿件位置尚待核对。', 'muted-text'));
      const mapping = details('查看拆分、合并与关联说明', parent);
      for (const span of rows('atomic_comment_source_spans', 'comment_id', cid)) {
        const card = el('div', undefined, 'rm-sub-card');
        card.append(link('thread:' + span.thread_id, shortThread(span.thread_id)), el('div', span.excerpt_text, 'rm-quote-block'), el('p', span.note, 'muted-text'), button('对这条关联反馈', () => {
          setTier2Tab('notes');
          $('target').value = 'relation:' + span.thread_id + ':' + cid;
          loadRequest();
          $('request-note').focus();
        }));
        mapping.append(card);
      }
    }
  }

  function renderMaterials(parent, cid) {
    const appendix = details('查看补材建议、已接收材料与阻断原因', parent);
    for (const row of rows('comment_blockers', 'comment_id', cid)) {
      const box = el('div', row.message, 'rm-alert-box is-danger');
      appendix.append(box);
    }
    for (const row of rows('supplement_suggestion_items', 'comment_id', cid)) {
      const card = el('div', undefined, 'rm-sub-card');
      card.append(el('strong', row.request_summary + ' '), el('span', name(row.status), 'badge badge-warm'), el('p', row.request_recommendation));
      appendix.append(card);
    }
    table('材料接收记录', b.supplement_intake_items, appendix);
    table('材料使用位置', rows('supplement_landing_links', 'comment_id', cid), appendix);
    table('补材与接收关联', rows('supplement_suggestion_intake_links', 'comment_id', cid), appendix);
    appendix.append(el('p', '补充材料文件交给助手核对；请在反馈中写明建议。', 'muted-text'));
  }

  function renderCoverage(parent) {
    $('object-heading').textContent = '原始意见是否都已整理？';
    parent.append(el('p', '按原文顺序阅读。点击标色句子，下方溯源区与右侧反馈区会联动定位对应的修订事项。', 'muted-text'));
    const originals = b.review_comment_source_documents;
    coverageDocumentId = originals.some((row) => row.source_document_id === coverageDocumentId) ? coverageDocumentId : rows('raw_thread_source_spans', 'thread_id', selectedThread)[0]?.source_document_id || originals[0]?.source_document_id;
    const tabs = el('div', undefined, 'tabs-row');
    for (const doc of originals) {
      const node = button(doc.source_label, () => { coverageDocumentId = doc.source_document_id; renderCandidate(); }, 'btn btn-surface btn-xs');
      node.setAttribute('aria-pressed', String(coverageDocumentId === doc.source_document_id));
      tabs.append(node);
    }
    parent.append(tabs);
    const legend = el('div', undefined, 'legend');
    legend.append(el('span', '■ 已对应修订事项', 'covered'), el('span', '■ 重复要求（保留来源）', 'duplicate'), el('span', '■ 未标注'));
    parent.append(legend);
    const doc = originals.find((row) => row.source_document_id === coverageDocumentId);
    if (doc) {
      const chars = Array.from(doc.original_text);
      const spans = rows('raw_thread_source_spans', 'source_document_id', doc.source_document_id);
      const breaks = [...new Set([0, chars.length, ...spans.flatMap((row) => [row.start_offset, row.end_offset])])].sort((a, c) => a - c);
      const body = el('div', undefined, 'document-box');
      body.setAttribute('aria-label', '完整原始意见文档');
      let covered = 0;
      for (let i = 0; i < breaks.length - 1; i += 1) {
        const start = breaks[i], end = breaks[i + 1];
        const matches = spans.filter((row) => row.start_offset <= start && row.end_offset >= end);
        const primary = matches.find((row) => row.span_role !== 'duplicate_filtered') || matches[0];
        const text = chars.slice(start, end).join('');
        if (primary) {
          covered += end - start;
          const fragment = el('button', text, 'span ' + (primary.span_role === 'duplicate_filtered' ? 'duplicate' : 'covered') + (primary.thread_id === selectedThread ? ' active' : ''));
          fragment.type = 'button';
          fragment.addEventListener('click', () => {
            coverageDocumentId = doc.source_document_id;
            selectedThread = primary.thread_id;
            const atom = rows('atomic_comment_source_spans', 'thread_id', primary.thread_id).find((row) => row.excerpt_text.includes(text));
            go(atom ? 'comment:' + atom.comment_id : 'thread:' + primary.thread_id);
          });
          body.append(fragment);
        } else {
          body.append(document.createTextNode(text));
        }
      }
      parent.append(el('span', '已标注 ' + (chars.length ? Math.round(1000 * covered / chars.length) / 10 : 0) + '%', 'badge badge-success'), body);
      const note = el('div', undefined, 'rm-sub-card');
      note.append(el('h4', '当前拆分与合并'));
      for (const row of rows('atomic_comment_source_spans', 'thread_id', selectedThread)) {
        const line = el('div', undefined, 'actions-row');
        line.append(link('comment:' + row.comment_id, shortComment(row.comment_id)), el('span', row.note || comments.get(row.comment_id)?.required_action));
        note.append(line);
      }
      parent.append(note);
      const appendix = details('查看覆盖数字和完整对应表', parent);
      const nonDuplicate = breaks.slice(0, -1).reduce((total, start, i) => total + (spans.some((row) => row.span_role !== 'duplicate_filtered' && row.start_offset <= start && row.end_offset >= breaks[i + 1]) ? breaks[i + 1] - start : 0), 0);
      metrics([[covered + '/' + chars.length, '已标注字符'], [chars.length - covered, '未标注字符'], [(chars.length ? Math.round(1000 * nonDuplicate / chars.length) / 10 : 0) + '%', '去重后覆盖率'], [b.raw_review_threads.length + ' → ' + b.atomic_comments.length, '原始意见 → 修订事项']], appendix);
      table('原文片段与位置', spans, appendix);
      table('全部拆分与合并说明', b.atomic_comment_source_spans, appendix);
      table('覆盖与遗漏', rows('review_comment_coverage_segments', 'source_document_id', doc.source_document_id), appendix);
      table('覆盖片段关联意见', b.review_comment_coverage_segment_comment_links.filter((row) => row.source_document_id === doc.source_document_id), appendix);
      table('完整对应关系', b.raw_thread_atomic_links, appendix);
    } else {
      parent.append(el('div', '原始意见文档尚未准备，请交给助手核对。', 'rm-alert-box is-warn'));
    }
  }

  function renderBoard(parent, cid) {
    $('object-heading').textContent = b.atomic_comments.length + ' 项修订工作怎么安排？';
    parent.append(el('p', '点击任意行核对下一步、证据缺口、依赖与稿件位置；整板确认绑定完整工作板候选。', 'muted-text'));
    const wrap = el('div', undefined, 'table-wrap');
    const t = el('table');
    const head = el('tr');
    ['编号', '修订事项摘要', '优先级', 'Agent 状态', '证据缺口', '草稿处置', '稿件位置'].forEach((h) => head.append(el('th', h)));
    t.append(head);
    for (const item of b.atomic_comments) {
      const state = rows('atomic_comment_state', 'comment_id', item.comment_id)[0];
      const disp = draft.feedback.dispositions.find((row) => row.target_id === 'comment:' + item.comment_id);
      const tr = el('tr', undefined, 'clickable-row' + (item.comment_id === cid ? ' is-active-row' : ''));
      tr.addEventListener('click', () => go('comment:' + item.comment_id));
      const tdId = el('td'); tdId.append(el('strong', shortComment(item.comment_id)));
      const tdState = el('td'); tdState.append(el('span', name(state?.status ?? '未知'), 'badge ' + (commentBlocked(item.comment_id) ? 'badge-danger' : 'badge-warm')));
      const tdGap = el('td'); tdGap.append(el('span', state?.evidence_gap === 'yes' ? '需补证据' : state?.evidence_gap === 'no' ? '证据可核对' : '待核对', 'badge ' + (state?.evidence_gap === 'yes' ? 'badge-warn' : 'badge-muted')));
      const tdDisp = el('td'); tdDisp.append(el('span', disp ? (dispLabels[disp.action] || disp.action) : '未处置', 'badge ' + (disp ? 'badge-agent' : 'badge-muted')));
      const locs = rows('atomic_comment_target_locations', 'comment_id', item.comment_id).map((row) => row.target_location).join('、') || '待定位';
      tr.append(tdId, el('td', item.canonical_summary), el('td', name(state?.priority ?? '未知')), tdState, tdGap, tdDisp, el('td', locs));
      t.append(tr);
    }
    wrap.append(t);
    parent.append(wrap);
    if (!cid) return;
    const focus = el('div', undefined, 'rm-sub-card');
    const item = comments.get(cid);
    focus.append(el('h3', shortComment(cid) + ' · ' + item.canonical_summary));
    for (const analysis of rows('atomic_comment_analysis_links', 'comment_id', cid)) {
      const list = el('dl', undefined, 'kv');
      [['现有主张', analysis.manuscript_claim_or_section], ['已有材料', analysis.existing_evidence], ['仍需解决', analysis.gap_summary]].forEach(([k, v]) => list.append(el('dt', k), el('dd', v || '暂无记录')));
      focus.append(list);
    }
    fields(rows('atomic_comment_state', 'comment_id', cid)[0], ['next_action'], focus);
    const appendix = details('查看依赖、来源与稿件位置', focus);
    table('证据与依赖', rows('atomic_comment_analysis_links', 'comment_id', cid), appendix);
    table('稿件位置', rows('atomic_comment_target_locations', 'comment_id', cid), appendix);
    parent.append(focus);
    renderMaterials(parent, cid);
  }

  function renderStrategy(parent, cid) {
    const item = comments.get(cid);
    $('object-heading').textContent = item ? shortComment(cid) + ' · ' + item.canonical_summary : '当前策略尚待核对';
    parent.append(el('p', '核对建议立场、修改动作与所需材料，再在右侧确认范围或写明调整意见。', 'muted-text'));
    if (!item) return;
    const card = rows('strategy_cards', 'comment_id', cid)[0];
    infoCard('建议立场', card?.proposed_stance, parent);
    infoCard('立场理由', card?.stance_rationale, parent);
    parent.append(el('h4', '计划修改动作'));
    for (const action of rows('strategy_card_actions', 'comment_id', cid)) {
      const box = el('div', undefined, 'rm-sub-card');
      const locs = rows('strategy_action_target_locations', 'comment_id', cid).filter((row) => row.action_order === action.action_order).map((row) => row.target_location).join('、') || '待核对';
      box.append(el('strong', action.manuscript_change), el('p', '位置：' + locs + ' · 回复用途：' + action.expected_response_letter_effect, 'muted-text'));
      parent.append(box);
    }
    parent.append(el('h4', '需要核对的材料'));
    for (const row of rows('strategy_card_evidence_items', 'comment_id', cid)) {
      const box = el('div', undefined, 'rm-sub-card');
      box.append(el('strong', row.required_material + ' '), el('span', row.available_now === 'yes' ? '可用' : row.available_now === 'no' ? '缺失' : '待核对', 'badge ' + (row.available_now === 'no' ? 'badge-warn' : 'badge-success')), el('p', row.gap_note || ''));
      parent.append(box);
    }
    const appendix = details('查看待确认问题、候选修改与完成条件', parent);
    for (const row of rows('strategy_card_pending_confirmations', 'comment_id', cid)) appendix.append(el('p', row.message));
    for (const row of rows('strategy_action_manuscript_execution_items', 'comment_id', cid)) {
      infoCard('候选修改文字', row.content_text, appendix);
      fields(row, ['category', 'rationale', 'target_scope_note'], appendix);
    }
    for (const row of rows('comment_response_drafts', 'comment_id', cid)) {
      infoCard('候选回复', row.draft_text, appendix);
      infoCard('回复理由', row.rationale, appendix);
    }
    appendix.append(el('h4', '完成条件'));
    const completion = rows('comment_completion_status', 'comment_id', cid)[0];
    const checks = el('ul', undefined, 'checklist');
    for (const field of ['manuscript_execution_items_done', 'response_draft_done', 'evidence_gap_closed', 'user_strategy_confirmed', 'one_to_one_link_checked', 'export_ready']) {
      checks.append(el('li', labels[field] + ' · ' + name(completion?.[field] ?? '待核对'), completion?.[field] === 'yes' ? 'done' : ''));
    }
    appendix.append(checks);
    table('措辞候选', rows('action_copy_variants', 'comment_id', cid), appendix);
    table('所选措辞', rows('selected_action_copy_variants', 'comment_id', cid), appendix);
    renderMaterials(parent, cid);
  }

  function comparePair(location, pair, parent) {
    const beforeLocation = docs.get(location.document_id).role === 'before' ? location : pair;
    const afterLocation = beforeLocation === location ? pair : location;
    const before = blocks.get(beforeLocation.block_id).text.slice(beforeLocation.start, beforeLocation.end);
    const after = blocks.get(afterLocation.block_id).text.slice(afterLocation.start, afterLocation.end);
    let prefix = 0, suffix = 0;
    while (prefix < Math.min(before.length, after.length) && before[prefix] === after[prefix]) prefix += 1;
    while (suffix < Math.min(before.length, after.length) - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix += 1;
    const grid = el('div', undefined, 'comparison-grid');
    [[before, '修改前', 'changed-before'], [after, '修改后', 'changed-after']].forEach(([text, label, changeClass]) => {
      const box = el('div');
      box.append(el('h4', label));
      const body = el('div', undefined, 'doc-block');
      body.append(document.createTextNode(text.slice(0, prefix)), el('span', text.slice(prefix, text.length - suffix), changeClass), document.createTextNode(suffix ? text.slice(-suffix) : ''));
      box.append(body);
      grid.append(box);
    });
    parent.append(grid);
  }

  function renderRound(parent, cid) {
    $('object-heading').textContent = (w.context.round_id ? '第 ' + w.context.round_id + ' 轮' : '本轮') + '修改与回复预览';
    parent.append(el('p', '逐条核对稿件改动、审稿意见回复与交付文件状态；已读标记不等同于确认采纳。', 'muted-text'));
    const done = b.revision_plan_actions.filter((row) => row.status === 'done' || row.status === 'completed').length;
    metrics([[done + ' / ' + b.revision_plan_actions.length, '计划修改已完成'], [b.response_thread_rows.length + ' / ' + b.raw_review_threads.length, '审稿意见有回复'], [b.revision_action_logs.length, '修改记录'], [b.supplement_intake_items.filter((row) => row.decision === 'accepted' || row.decision === 'accept').length, '已接收补充材料']], parent);
    const source = threads.get(selectedThread);
    const reply = rows('response_thread_rows', 'thread_id', selectedThread)[0];
    if (source) parent.append(el('h4', shortThread(source.thread_id) + ' · ' + source.normalized_summary));
    if (reply) {
      const box = el('div', undefined, 'rm-response-box');
      box.append(el('strong', '建议回复'), el('p', reply.response_explanation), el('strong', '回复对应的改动'), el('p', reply.key_revision_excerpt), el('p', '修改范围：' + reply.modification_scope, 'muted-text'));
      parent.append(box);
    } else {
      parent.append(el('div', '这条原始意见尚无回复。', 'rm-alert-box is-warn'));
    }
    parent.append(el('h4', '稿件改动 · ' + shortComment(cid)));
    const locations = w.locations.filter((row) => row.comment_id === cid);
    const paired = new Set();
    let unmatched = null;
    for (const loc of locations) {
      if (paired.has(loc.location_id)) continue;
      const pair = w.locations.find((row) => row.location_id === loc.paired_location_id);
      if (pair) { parent.append(el('p', loc.label, 'muted-text')); comparePair(loc, pair, parent); paired.add(loc.location_id); paired.add(pair.location_id); }
      else {
        unmatched ||= details('查看未配对的冻结原文与日志片段', parent);
        unmatched.append(el('p', loc.label + '（无可靠前后配对，保留冻结原文供核对）', 'muted-text'));
        renderBlock(blocks.get(loc.block_id), unmatched);
      }
    }
    const coverage = details('查看全部意见的回复与覆盖', parent);
    for (const thread of b.raw_review_threads) {
      const box = el('div', undefined, 'rm-sub-card');
      const response = rows('response_thread_rows', 'thread_id', thread.thread_id)[0];
      box.append(link('thread:' + thread.thread_id, targetLabel('thread:' + thread.thread_id)), document.createTextNode(' '), el('span', response ? '已有回复' : '尚无回复', 'badge ' + (response ? 'badge-success' : 'badge-warn')));
      if (response) {
        box.append(el('p', response.modification_scope, 'muted-text'));
        const full = details('查看完整原文与回复', box);
        full.append(el('div', thread.original_text, 'rm-quote-block'));
        fields(response, ['response_resolution_kind', 'key_revision_excerpt', 'response_explanation', 'latex_excerpt', 'latex_response_text'], full);
      }
      coverage.append(box);
    }
    table('回复与修订对应', b.response_thread_resolution_links, coverage);
    const logs = details('查看相关修改记录与执行安排', parent);
    const planIds = new Set(rows('revision_plan_actions', 'comment_id', cid).map((row) => row.plan_action_id));
    const logIds = new Set([...rows('revision_action_log_thread_links', 'thread_id', selectedThread).map((row) => row.log_id), ...b.revision_action_log_plan_links.filter((row) => planIds.has(row.plan_action_id)).map((row) => row.log_id)]);
    for (const log of b.revision_action_logs.filter((row) => logIds.has(row.log_id))) {
      const box = el('div', undefined, 'rm-sub-card');
      box.append(el('strong', log.log_id + ' · ' + log.summary));
      fields(log, ['status', 'change_note', 'response_note'], box);
      for (const row of rows('revision_action_log_entries', 'log_id', log.log_id)) fields(row, ['target_file', 'target_locator', 'change_summary', 'rationale', 'evidence_source', 'expected_response_use'], box);
      table('日志前后原文', rows('revision_action_log_file_diffs', 'log_id', log.log_id), box);
      logs.append(box);
    }
    table('修订安排', b.revision_plan_actions, logs);
    table('计划依赖', b.revision_plan_dependencies, logs);
    table('回复日志关联', b.response_thread_action_log_links.filter((row) => logIds.has(row.log_id)), logs);
    table('工作文件记录', b.working_copy_file_state, logs);
    const outputs = details('查看写作要求与交付文件状态', parent);
    table('写作要求', b.style_profile_rules, outputs);
    for (const artifact of b.export_artifacts) {
      const box = el('div', undefined, 'rm-sub-card');
      const captured = w.sources.files.some((file) => file.path === artifact.output_path);
      box.append(el('strong', artifact.artifact_name), el('p', name(artifact.artifact_status) + ' · ' + artifact.output_path), el('p', captured ? '已捕获实际文件' : '实际文件尚未核对，请交给助手检查。', 'muted-text'));
      outputs.append(box);
    }
    table('交付修改', b.export_patches.filter((row) => row.comment_id === cid), outputs);
    parent.append(el('div', '正式确认仍待对话处理：' + (w.context.formal_status || '未知'), 'rm-alert-box is-warn'));
    renderMaterials(parent, cid);
  }

  function renderCandidate() {
    const parent = $('candidate');
    parent.replaceChildren();
    const cid = selectedComments()[0];
    const scope = currentScope();
    const guides = {
      coverage: ['01 · 核对原始审稿意见覆盖', '按原文顺序核对标色片段及拆分/合并说明；遗漏或异议写在右侧反馈区。'],
      board: ['02 · 核对整体工作板安排', '浏览各项修订的优先级、证据缺口与依赖，逐项留下草稿反馈后再显式确认整板范围。'],
      strategy: ['03 · 聚焦当前 active 策略', '核对建议立场、稿件修改动作与所需材料；浏览其他条目不会改变执行焦点。'],
      round: ['04 · 核对本轮改稿与回复', '逐条检查前后对照与回复覆盖；“已看完”仅作查阅标记，不等同于确认。'],
    };
    $('guide').replaceChildren(el('strong', guides[stage][0]), el('p', guides[stage][1]));
    renderAlerts(cid);
    if (stage === 'coverage') renderCoverage(parent);
    else if (stage === 'board') renderBoard(parent, cid);
    else if (stage === 'strategy') renderStrategy(parent, cid);
    else renderRound(parent, cid);

    const next = details('查看全局待处理事项、稿件结构与主要论点', parent);
    next.append(el('p', '确认范围：' + stageNames[scope.kind] + '。筛选只影响显示。'), el('p', w.next_step));
    for (const note of w.unresolved) next.append(el('div', note, 'rm-alert-box is-warn'));
    for (const row of w.pending_feedback) next.append(el('div', name(row.status) + ' · ' + row.note, 'rm-alert-box is-warn'));
    table('整体待确认事项', b.workflow_pending_user_confirmations, next);
    table('全局阻断', b.workflow_global_blockers, next);
    table('稿件结构', b.manuscript_sections, next);
    table('主要论点', b.manuscript_claims, next);
    renderTrace();
    renderSummary();
  }

  function renderDirectory() {
    const parent = $('documents');
    parent.replaceChildren();
    for (const doc of w.documents) {
      const btn = button('', () => {
        $('reading-panel').open = true;
        reading = { mode: 'document', document_id: doc.document_id, start: 0 };
        renderReading();
        if (narrow.matches) { mobileDrawer = null; applyMobileDrawers(); }
        rsScrollIntoContainer($('rmCenterScroll'), $('reading-panel'), { block: 'start', behavior: 'smooth' });
      }, 'rm-comment-item');
      btn.append(el('span', doc.title, 'rm-comment-id'), el('span', `${doc.role} · ${doc.blocks.length} 个区块${doc.source_path ? ' · ' + doc.source_path : ''}`, 'rm-comment-title'));
      parent.append(btn);
    }
  }

  function addText(parent, text, blockId, offset = 0) {
    const annotations = draft.feedback.annotations.filter((row) => row.anchor?.kind === 'text' && row.anchor.block_id === blockId);
    const ends = [...new Set([0, text.length, ...annotations.flatMap((row) => [Math.max(0, row.anchor.start - offset), Math.min(text.length, row.anchor.end - offset)])])].filter((v) => v >= 0 && v <= text.length).sort((a, c) => a - c);
    for (let i = 0; i < ends.length - 1; i += 1) {
      const start = ends[i], end = ends[i + 1];
      const overlapping = annotations.filter((row) => row.anchor.start <= start + offset && row.anchor.end >= end + offset);
      const node = el(overlapping.length ? 'mark' : 'span', text.slice(start, end));
      if (overlapping.length) {
        node.tabIndex = 0;
        node.title = overlapping.map((row) => row.note).join('\n');
        const show = () => {
          tell(overlapping.map((row) => row.note).join('；'));
          setTier2Tab('recorded');
          rsScrollIntoContainer($('rm-right'), $('feedback-list'), { block: 'nearest' });
        };
        node.addEventListener('click', show);
        node.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(); } });
      }
      parent.append(node);
    }
  }

  function renderBlock(block, parent) {
    const card = el('div', undefined, 'doc-block-wrap');
    const content = el('div', undefined, 'doc-block');
    content.dataset.blockId = block.id;
    content.dataset.kind = block.kind;
    content.tabIndex = 0;
    if (block.kind === 'image') {
      const asset = w.assets.find((row) => row.id === block.resource_id);
      if (asset && /^image\/(?:png|jpeg|gif|webp)$/.test(asset.mime)) {
        const img = el('img');
        img.src = `data:${asset.mime};base64,${asset.base64}`;
        img.alt = block.text || '冻结图片';
        content.append(img);
      } else {
        content.append(el('span', block.text || '图片不可用'));
      }
    } else if (block.runs.length && !draft.feedback.annotations.some((row) => row.anchor?.block_id === block.id)) {
      for (const run of block.runs) {
        let node = el('span', run.text);
        for (const mark of run.marks) {
          const wrap = el(mark === 'strong' ? 'strong' : mark === 'emphasis' ? 'em' : mark === 'code' ? 'code' : 'span');
          wrap.append(node);
          node = wrap;
        }
        content.append(node);
      }
    } else {
      addText(content, block.text, block.id);
    }
    if (block.kind === 'heading') content.style.fontSize = `${Math.max(1, 1.45 - (block.level || 1) * 0.12)}rem`;
    card.append(content);
    const tools = el('div', undefined, 'block-tools');
    tools.append(button('批注此区块', () => addAnnotation({ kind: 'whole', snapshot_id: w.snapshot_id, block_id: block.id, exact_quote: block.text, prefix: '', suffix: '', resource_id: block.resource_id })));
    if (block.note) tools.append(el('small', block.note));
    card.append(tools);
    parent.append(card);
  }

  function sectionRanges(doc) {
    const starts = [0, ...doc.blocks.map((block, index) => block.kind === 'heading' && index > 0 ? index : -1).filter((index) => index >= 0)];
    const result = [];
    for (let i = 0; i < starts.length; i += 1) {
      const start = starts[i], end = starts[i + 1] ?? doc.blocks.length;
      for (let offset = start; offset < end; offset += 80) {
        result.push({ start: offset, end: Math.min(offset + 80, end), title: `${doc.blocks[start].kind === 'heading' ? doc.blocks[start].text : '文档开头'}${offset > start ? ' · 续页' : ''}` });
      }
    }
    return result;
  }

  function renderReading() {
    const parent = $('reading'), mode = $('reading-mode');
    parent.replaceChildren();
    mode.replaceChildren();
    clearSelection();
    mode.append(button('查看相关片段', () => { reading.mode = 'related'; renderReading(); }));
    if (reading.mode === 'document') {
      const doc = docs.get(reading.document_id);
      const ranges = sectionRanges(doc);
      const select = el('select', undefined, 'select-compact');
      select.setAttribute('aria-label', '文档章节');
      ranges.forEach((range) => { const option = el('option', range.title); option.value = String(range.start); select.append(option); });
      if (!ranges.some((range) => range.start === reading.start)) reading.start = 0;
      select.value = String(reading.start);
      select.addEventListener('change', () => { reading.start = Number(select.value); renderReading(); });
      mode.append(el('h3', doc.title), select);
      const range = ranges.find((row) => row.start === reading.start) || ranges[0];
      for (const block of doc.blocks.slice(range.start, range.end)) renderBlock(block, parent);
      const original = details('完整冻结原文', parent);
      original.addEventListener('toggle', () => {
        if (original.open && original.children.length === 1) original.append(el('div', doc.original_text, 'doc-block'));
        else if (!original.open && original.children.length > 1) original.lastChild.remove();
      });
      return;
    }
    const cids = selectedComments();
    const locations = w.locations.filter((row) => cids.includes(row.comment_id));
    const displayed = new Set();
    const paired = new Set();
    if (!locations.length) parent.append(el('div', '尚无可靠稿件定位。请从左侧“冻结文档目录”查看完整冻结内容并交给 Agent 核对。', 'rm-alert-box is-warn'));
    for (const location of locations) {
      const label = el('div', undefined, 'actions-row');
      label.append(el('span', `${location.comment_id} · ${location.label}`, 'badge badge-warm'), button('打开所在章节', () => openLocation(location)));
      parent.append(label);
      if (!displayed.has(location.block_id)) {
        const doc = docs.get(location.document_id);
        const index = doc.blocks.findIndex((block) => block.id === location.block_id);
        const nextHeading = doc.blocks.findIndex((block, i) => i > index && block.kind === 'heading');
        const excerpt = doc.blocks[index].kind === 'heading' ? doc.blocks.slice(index, Math.min(index + 4, nextHeading < 0 ? doc.blocks.length : nextHeading)) : [doc.blocks[index]];
        for (const block of excerpt) { if (!displayed.has(block.id)) renderBlock(block, parent); displayed.add(block.id); }
      }
      if (stage === 'round') {
        const pair = w.locations.find((row) => row.location_id === location.paired_location_id);
        if (pair && !paired.has(pair.location_id)) { comparePair(location, pair, parent); paired.add(location.location_id); paired.add(pair.location_id); }
        else if (!pair) parent.append(el('p', '此位置没有可靠前后配对。保留冻结原文和日志片段供核对。', 'muted-text'));
      }
    }
  }

  function renderTriStates() {
    const cid = selectedComments()[0];
    const state = cid ? rows('atomic_comment_state', 'comment_id', cid)[0] : null;
    $('tri-agent').textContent = cid ? (commentBlocked(cid) ? '补材阻断' : commentUnlocated(cid) ? '未定位' : name(state?.status ?? '未知')) : '未知';
    const prior = draft.feedback.dispositions.find((row) => row.target_id === targetForFeedback());
    $('tri-draft').textContent = prior ? (dispLabels[prior.action] || prior.action) : '未处置';
    $('tri-graph').textContent = w.context.formal_status || '未知';
  }

  function syncDispButtons(action) {
    Array.from($('rm-disp-bar').querySelectorAll('[data-disp]')).forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.disp === action));
    });
  }

  function loadRequest() {
    const options = stage === 'coverage' ? [['', '尚未处置'], ['include', '认可整理'], ['adjust', '请求调整拆分或合并'], ['exclude', '排除这项要求'], ['defer', '待核对']]
      : stage === 'board' ? [['', '尚未处置'], ['include', '认可安排'], ['adjust', '请求调整安排'], ['defer', '暂缓处理'], ['exclude', '排除这项修订']]
        : stage === 'strategy' ? [['', '尚未处置'], ['include', '认可策略'], ['adjust', '请求调整策略'], ['defer', '材料或判断待核对'], ['exclude', '不采用这项策略']]
          : [['', '尚未处置'], ['include', '改动与回复可接受'], ['adjust', '请求修改稿件或回复'], ['defer', '仍需核对'], ['exclude', '不采用这项改动']];
    $('disposition').replaceChildren(...options.map(([value, label]) => { const option = el('option', label); option.value = value; return option; }));
    const prior = draft.feedback.dispositions.find((row) => row.target_id === targetForFeedback());
    $('disposition').value = prior?.action || '';
    $('request-note').value = prior?.note || '';
    syncDispButtons(prior?.action || '');
    renderTriStates();
  }

  function renderTarget() {
    const select = $('target');
    select.replaceChildren();
    const scope = currentScope();
    const targets = [...new Set([`scope:${scope.scope_id}`, selected, ...w.scopes.filter((row) => row.kind !== 'strategy').flatMap((row) => row.target_ids)])].filter((target) => targetScope(target).target_ids.includes(target) || target.startsWith('scope:'));
    for (const target of targets) { const option = el('option', targetLabel(target)); option.value = target; select.append(option); }
    const defaultTarget = stage === 'round' && selectedThread ? 'thread:' + selectedThread : selected;
    select.value = targets.includes(defaultTarget) ? defaultTarget : `scope:${scope.scope_id}`;
    loadRequest();
    $('focus-request').disabled = !selected.startsWith('comment:');
    const hasFocusReq = draft.feedback.focus_requests.some((row) => row.target_id === selected);
    $('focus-request').lastElementChild.textContent = hasFocusReq ? '已请求切换焦点' : '请求切换执行焦点';
    $('overall').value = draft.feedback.overall_note.find((row) => row.scope_id === scope.scope_id)?.note || '';
    $('feedback-target').textContent = stage === 'round' ? shortThread(selectedThread) : shortComment(selectedComments()[0]);
    const note = $('focus-note');
    note.hidden = stage !== 'strategy' || selectedComments()[0] === w.context.active_comment_id;
    note.replaceChildren();
    if (!note.hidden) {
      note.append(
        el('p', `正在浏览 ${shortComment(selectedComments()[0])}；本次审阅执行焦点仍为 ${shortComment(w.context.active_comment_id)}。`),
        button('请助手切换焦点', () => {
          put('focus_requests', makeEntry(selected, '请评估切换执行焦点到 ' + selected.slice(8)));
          tell('已记录焦点请求；当前执行焦点未改变。');
          renderTarget();
        }, 'btn btn-secondary btn-xs'),
      );
    }
    renderConfirm();
  }

  function renderConfirm() {
    const parent = $('confirm-area');
    const tier = $('confirm-tier');
    parent.replaceChildren();
    const scope = currentScope();
    if (stage === 'round') {
      tier.classList.remove('is-confirm-tier', 'is-confirmed');
      const seen = draft.feedback.seen.some((row) => row.scope_id === 'round');
      const head = el('div', undefined, 'rm-tier-head');
      head.append(el('span', '本轮已读进度', 'rm-tier-title'), el('span', seen ? '已标记已看完' : '仅作查阅标记', 'badge ' + (seen ? 'badge-success' : 'badge-muted')));
      const mark = button(seen ? '取消本轮看完标记' : '标记本轮已看完', () => {
        if (seen) draft.feedback.seen = draft.feedback.seen.filter((row) => row.scope_id !== 'round');
        else put('seen', { ...makeEntry('scope:round', ''), scope_id: 'round', target_id: 'scope:round' });
        save();
      }, seen ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm');
      parent.append(head, el('p', '“已看完”仅表示已核对本轮改动与回复，不等同于阶段范围确认或正式放行。', 'muted-text'), mark);
      return;
    }

    tier.classList.add('is-confirm-tier');
    if (stage === 'strategy' && scope.kind !== 'strategy') {
      tier.classList.remove('is-confirmed');
      parent.append(el('div', '执行焦点未知，请交给 Agent 核对当前策略候选。', 'rm-alert-box is-warn'));
      return;
    }

    const confirmed = draft.feedback.confirmations.some((row) => row.scope_id === scope.scope_id);
    const blocked = confirmationBlocked(scope);
    tier.classList.toggle('is-confirmed', confirmed && !blocked);

    const head = el('div', undefined, 'rm-tier-head');
    head.append(
      el('span', `范围确认 · ${stageNames[stage]}`, 'rm-tier-title'),
      el('span', confirmed ? '已确认范围（草稿）' : blocked ? '存在阻断或待决' : '待显式确认', 'badge ' + (confirmed ? 'badge-success' : blocked ? 'badge-danger' : 'badge-warn')),
    );
    parent.append(head, el('p', `显式绑定完整${stageNames[scope.kind]}候选（${scope.target_ids.length} 项）及依赖。单条草稿不等同于本范围确认。`, 'muted-text'));

    if (confirmed) {
      const row = el('div', undefined, 'row');
      row.style.justifyContent = 'space-between';
      row.append(
        el('span', '已记录本阶段范围确认建议', 'badge badge-success'),
        button('撤回本次内部确认', () => {
          draft.feedback.confirmations = draft.feedback.confirmations.filter((item) => item.scope_id !== scope.scope_id);
          confirmCheckState[scope.scope_id] = false;
          save();
        }, 'btn btn-surface btn-xs'),
      );
      parent.append(row);
    } else if (blocked) {
      parent.append(el('div', '本范围存在未决反馈、需调整项或补材阻断，待核对后再确认。', 'rm-alert-box is-warn'));
      const disabledBtn = button(`确认${stageNames[stage]}候选`, () => {}, 'btn btn-primary btn-sm');
      disabledBtn.disabled = true;
      parent.append(disabledBtn);
    } else {
      const checkRow = el('label', undefined, 'confirm-check-row');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!confirmCheckState[scope.scope_id];
      const confirmBtn = button(`确认${stageNames[stage]}范围建议`, () => {
        if (!confirmationBlocked(scope)) {
          put('confirmations', { ...makeEntry(`scope:${scope.scope_id}`, ''), scope_id: scope.scope_id, target_id: `scope:${scope.scope_id}`, kind: scope.kind, members: [...scope.target_ids] });
        }
      }, 'btn btn-primary btn-sm');
      confirmBtn.disabled = !cb.checked;
      cb.addEventListener('change', () => {
        confirmCheckState[scope.scope_id] = cb.checked;
        confirmBtn.disabled = !cb.checked;
      });
      checkRow.append(cb, el('span', `我已核对本阶段完整候选及依赖关系，显式确认“${stageNames[stage]}”范围建议`));
      parent.append(checkRow, confirmBtn);
    }
  }

  function renderFeedback() {
    const list = $('feedback-list');
    list.replaceChildren();
    let count = 0;
    for (const category of categories) {
      for (const row of draft.feedback[category]) {
        count += 1;
        const card = el('div', undefined, 'feedback-row');
        card.append(el('strong', `${categoryNames[category]} · ${targetLabel(row.target_id)}`));
        card.append(el('span', `核对范围：${stageNames[scopes.get(row.scope_id)?.kind] || row.scope_id}`, 'rm-hint'));
        if (row.anchor) card.append(el('div', `所指：${row.anchor.exact_quote}`, 'muted-text'));
        if (row.note) card.append(el('div', row.note, 'field-note'));
        const rowActions = el('div', undefined, 'actions-row');
        if (row.action) rowActions.append(el('span', dispLabels[row.action] || row.action, 'badge badge-agent'));
        if (category === 'annotations') {
          rowActions.append(button('修改批注', () => {
            const text = window.prompt('批注内容', row.note);
            if (text !== null && text.trim()) { row.note = text.trim(); save(); renderReading(); }
          }, 'btn btn-surface btn-xs'));
        }
        rowActions.append(button('删除', () => {
          draft.feedback[category] = draft.feedback[category].filter((item) => item.feedback_id !== row.feedback_id);
          save();
          renderReading();
          loadRequest();
        }, 'btn btn-danger btn-xs'));
        if (row.anchor) {
          rowActions.append(button('查看区块', () => {
            const doc = w.documents.find((d) => d.blocks.some((blk) => blk.id === row.anchor.block_id));
            const index = doc.blocks.findIndex((blk) => blk.id === row.anchor.block_id);
            const range = sectionRanges(doc).find((r) => index >= r.start && index < r.end);
            reading = { mode: 'document', document_id: doc.document_id, start: range?.start || 0 };
            $('reading-panel').open = true;
            renderReading();
            const targetEl = document.querySelector(`[data-block-id="${CSS.escape(row.anchor.block_id)}"]`);
            if (targetEl) rsScrollIntoContainer($('rmCenterScroll'), targetEl, { block: 'center', behavior: 'smooth' });
          }, 'btn btn-surface btn-xs'));
        }
        card.append(rowActions);
        list.append(card);
      }
    }
    if (!count) list.append(el('p', '尚无已记录的反馈条目。', 'muted-text'));
    $('tier2-tab-recorded').textContent = `已记录 (${count})`;
    $('draft-status').textContent = `${count} 条本地反馈；已导出 ${draft.export_revision} 次。${draft.feedback.confirmations.length ? '含显式内部确认。' : '尚无内部确认。'}`;
  }

  function addAnnotation(anchor) {
    const note = $('annotation-note').value.trim();
    if (!note) {
      setTier2Tab('notes');
      tell('先在“独立批注”中填写内容，再选择批注范围。');
      $('annotation-note').focus();
      return;
    }
    draft.feedback.annotations.push({ ...makeEntry(targetForFeedback(), note), anchor });
    $('annotation-note').value = '';
    save();
    renderReading();
    tell('已保存独立批注。');
  }

  // Selection handling & keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearSelection();
      window.getSelection()?.removeAllRanges();
      if (mobileDrawer) { mobileDrawer = null; applyMobileDrawers(); }
    }
  });
  $('add-selection').addEventListener('pointerdown', (event) => event.preventDefault());
  $('add-selection').addEventListener('blur', () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) clearSelection();
  });
  document.addEventListener('selectionchange', () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      if (document.activeElement !== $('add-selection')) clearSelection();
      return;
    }
    const range = selection.getRangeAt(0);
    const toEl = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
    const startNode = toEl(range.startContainer)?.closest('[data-block-id]');
    const endNode = toEl(range.endContainer)?.closest('[data-block-id]');
    if (!startNode || startNode !== endNode) {
      clearSelection();
      if (startNode || endNode) tell('跨区块选区请分别批注。');
      return;
    }
    const block = blocks.get(startNode.dataset.blockId);
    if (!block || block.kind === 'image') return;
    const preceding = document.createRange();
    preceding.selectNodeContents(startNode);
    preceding.setEnd(range.startContainer, range.startOffset);
    const start = preceding.toString().length;
    const quote = range.toString();
    const end = start + quote.length;
    if (!quote || block.text.slice(start, end) !== quote) { clearSelection(); return; }
    selectionAnchor = { kind: 'text', snapshot_id: w.snapshot_id, block_id: block.id, start, end, exact_quote: quote, prefix: block.text.slice(Math.max(0, start - 24), start), suffix: block.text.slice(end, end + 24) };
    $('selection-quote').textContent = `选中：${quote.slice(0, 80)}`;
    $('selection-tools').hidden = false;
  });

  $('add-selection').addEventListener('click', () => { if (selectionAnchor) addAnnotation(selectionAnchor); });
  $('cancel-selection').addEventListener('click', () => { clearSelection(); window.getSelection()?.removeAllRanges(); });
  $('add-object-note').addEventListener('click', () => addAnnotation(null));

  function saveDispositionRequest() {
    const action = $('disposition').value;
    const note = $('request-note').value.trim();
    const target = targetForFeedback();
    if (!action) {
      draft.feedback.dispositions = draft.feedback.dispositions.filter((row) => row.target_id !== target);
      syncDispButtons('');
      save();
      tell('已清除该对象处置。');
      return;
    }
    if (action === 'adjust' && !note) {
      put('dispositions', { ...makeEntry(target, ''), action: 'defer' });
      $('disposition').value = 'defer';
      syncDispButtons('defer');
      tell('请写明调整内容；这项建议暂待核对。');
      $('request-note').focus();
      return;
    }
    put('dispositions', { ...makeEntry(target, note), action });
    syncDispButtons(action);
    tell('已保存处置与请求。');
  }
  $('save-request').addEventListener('click', saveDispositionRequest);
  $('disposition').addEventListener('change', saveDispositionRequest);
  $('rm-disp-bar').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-disp]');
    if (!btn) return;
    const next = $('disposition').value === btn.dataset.disp ? '' : btn.dataset.disp;
    $('disposition').value = next;
    saveDispositionRequest();
  });
  $('request-note').addEventListener('input', () => {
    const note = $('request-note').value.trim();
    const target = targetForFeedback();
    if (!note) {
      const prior = draft.feedback.dispositions.find((row) => row.target_id === target);
      if (prior) {
        if (prior.action === 'adjust') draft.feedback.dispositions = draft.feedback.dispositions.filter((row) => row !== prior);
        else prior.note = '';
        save();
      }
      return;
    }
    const action = $('disposition').value || 'defer';
    if (!$('disposition').value) $('disposition').value = action;
    syncDispButtons(action);
    put('dispositions', { ...makeEntry(target, note), action });
  });
  $('save-overall').addEventListener('click', () => {
    const scope = currentScope();
    const note = $('overall').value.trim();
    if (!note) {
      draft.feedback.overall_note = draft.feedback.overall_note.filter((row) => row.scope_id !== scope.scope_id);
      save();
    } else {
      put('overall_note', { ...makeEntry(`scope:${scope.scope_id}`, note), scope_id: scope.scope_id, target_id: `scope:${scope.scope_id}` });
    }
    tell('已保存整体说明。');
  });
  $('focus-request').addEventListener('click', () => {
    if (selected.startsWith('comment:')) {
      put('focus_requests', makeEntry(selected, `请评估切换执行焦点到 ${selected.slice(8)}`));
      tell('已记录焦点请求；当前执行焦点未改变。');
      renderTarget();
    }
  });
  $('target').addEventListener('change', loadRequest);
  $('search').addEventListener('input', () => { $('search-clear').hidden = !$('search').value; renderObjects(); });
  $('search-clear').addEventListener('click', () => { $('search').value = ''; $('search-clear').hidden = true; renderObjects(); });
  $('reviewer').addEventListener('change', renderObjects);
  $('status').addEventListener('change', renderObjects);

  function prepareResult() {
    const feedback = structuredClone(draft.feedback);
    feedback.confirmations = feedback.confirmations.filter((row) => {
      const scope = scopes.get(row.scope_id);
      return scope && !confirmationBlocked(scope);
    });
    const result = { schema_version: 'revision-master-review-result.v1', workspace: w, snapshot_id: w.snapshot_id, result_id: id(), draft_id: draft.draft_id, export_revision: draft.export_revision + 1, exported_at: new Date().toISOString(), feedback };
    const entries = categories.flatMap((cat) => feedback[cat]);
    if (entries.some((row) => !validEntry(row)) || new Set(entries.map((row) => row.feedback_id)).size !== entries.length) {
      tell('反馈引用无法核对，请交回 Agent 检查。');
      return null;
    }
    for (const row of feedback.annotations) {
      if (row.anchor) {
        const block = blocks.get(row.anchor.block_id);
        if (!block || row.anchor.snapshot_id !== w.snapshot_id || (row.anchor.kind === 'text' ? block.text.slice(row.anchor.start, row.anchor.end) !== row.anchor.exact_quote : block.text !== row.anchor.exact_quote)) {
          tell('批注锚点无法核对，请交回 Agent。');
          return null;
        }
      }
    }
    return result;
  }

  function acceptResult(result) {
    draft.export_revision = result.export_revision;
    save();
  }
  function downloadResult() {
    const result = prepareResult();
    if (!result) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
    const anchor = el('a');
    anchor.href = url;
    anchor.download = `revision-master-${w.snapshot_id}-${result.export_revision}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    acceptResult(result);
    tell('已发起备用下载；无法确认文件是否已保存。');
  }

  let submitting = false;
  async function submitResult() {
    if (!sessionBridge || submitting) return;
    const result = retryResult || prepareResult();
    if (!result) return;
    retryResult = result;
    submitting = true;
    $('export').disabled = $('download').disabled = true;
    $('export').lastElementChild.textContent = '提交中…';
    try {
      const receipt = await sessionBridge.submit(result);
      if (!receipt || typeof receipt.result_path !== 'string' || !receipt.result_path) throw new Error('审阅服务未返回保存路径。');
      acceptResult(result);
      lastSubmittedPath = receipt.result_path;
      $('submit-banner-title').textContent = `修订建议已提交（修订号 #${result.export_revision}）`;
      $('submit-banner-path').textContent = receipt.result_path;
      $('submit-banner').hidden = false;
      tell(`已提交完整结果；结果文件：${receipt.result_path}`);
    } catch (error) {
      tell('提交失败，草稿仍保留；可重试。' + (error?.message ? ' ' + error.message : ''));
    } finally {
      submitting = false;
      $('download').disabled = false;
      $('export').disabled = !sessionBridge;
      $('export').lastElementChild.textContent = '提交审阅结果';
    }
  }

  $('download').addEventListener('click', downloadResult);
  $('banner-download').addEventListener('click', downloadResult);
  $('export').addEventListener('click', submitResult);
  $('close-submit-banner').addEventListener('click', () => { $('submit-banner').hidden = true; });
  $('copy-path-btn').addEventListener('click', () => {
    if (!lastSubmittedPath) return;
    rsCopyText(lastSubmittedPath, (ok) => tell(ok ? '已复制结果路径。' : '无法访问剪贴板，请直接选中路径复制。'));
  });

  function renderStages() {
    $('stages').replaceChildren();
    const defs = [
      ['coverage', '01', '意见覆盖'],
      ['board', '02', '整体工作板'],
      ['strategy', '03', '当前策略'],
      ['round', '04', '本轮改稿与回复'],
    ];
    for (const [value, num, label] of defs) {
      const item = el('button', undefined, 'rm-stage-tab');
      item.type = 'button';
      item.setAttribute('role', 'tab');
      item.setAttribute('aria-selected', String(stage === value));
      item.setAttribute('aria-pressed', String(stage === value));
      item.addEventListener('click', () => {
        stage = value;
        renderStages();
        renderCandidate();
        renderReading();
        renderTarget();
      });
      let badge;
      if (value === 'round') {
        const seen = draft.feedback.seen.some((row) => row.scope_id === 'round');
        badge = el('span', seen ? '已标记已读' : '仅已读与反馈', 'badge ' + (seen ? 'badge-success' : 'badge-muted'));
      } else {
        const sc = scopeForStage(value);
        const confirmed = sc && draft.feedback.confirmations.some((row) => row.scope_id === sc.scope_id);
        badge = el('span', confirmed ? '已确认范围' : '待确认范围', 'badge ' + (confirmed ? 'badge-success' : 'badge-warn'));
      }
      item.append(el('span', num, 'rm-stage-num'), el('span', label), badge);
      $('stages').append(item);
    }
  }

  $('title').textContent = w.title;
  $('title').title = w.title;
  document.title = w.title;
  $('identity').textContent = `任务 ${w.context.task_id} · ${w.context.round_id ? `第 ${w.context.round_id} 轮` : '准备阶段'} · 冻结快照`;
  $('context').textContent = `正式状态：${w.context.formal_status || '未知'} · 执行焦点：${w.context.active_comment_id ? shortComment(w.context.active_comment_id) : '未知'} · 当前交接：${stageNames[w.context.stage]}`;
  $('counts').textContent = `${b.raw_review_threads.length} 条意见 · ${b.atomic_comments.length} 项修订`;

  fillFilters();
  applyMobileDrawers();
  removeBlockedConfirmations();
  renderStages();
  renderObjects();
  renderDirectory();
  renderCandidate();
  renderReading();
  renderTarget();
  renderFeedback();
})();
