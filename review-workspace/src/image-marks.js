var imageMarks = (function(){
  var current;
  var TOOLS = [
    { kind: 'point', label: '标记点', title: '添加点标记' },
    { kind: 'rectangle', label: '矩形', title: '添加矩形标记' },
    { kind: 'arrow', label: '箭头', title: '添加箭头标记' },
    { kind: 'freehand', label: '画笔', title: '添加自由画笔' },
  ];
  var SHAPE_LABEL = { point: '点', rectangle: '矩形', arrow: '箭头', freehand: '自由画笔' };

  function unit(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
  }

  function assertKeys(value, keys, label) {
    if (!isObject(value)) throw new Error(label + '必须是对象。');
    Object.keys(value).forEach(function (key) {
      if (keys.indexOf(key) === -1) throw new Error(label + '包含未知字段。');
    });
    keys.forEach(function (key) {
      if (!(key in value)) throw new Error(label + '缺少 ' + key + '。');
    });
  }

  function normalizedPoint(value, label) {
    assertKeys(value, ['x', 'y'], label);
    if (!unit(value.x) || !unit(value.y)) throw new Error(label + '必须使用归一化坐标。');
    return { x: value.x, y: value.y };
  }

  function normalizeMark(value) {
    if (!isObject(value)) throw new Error('图片标记必须是对象。');
    if (value.kind === 'point') {
      assertKeys(value, ['kind', 'x', 'y'], '点标记');
      if (!unit(value.x) || !unit(value.y)) throw new Error('点标记必须使用归一化坐标。');
      return { kind: 'point', x: value.x, y: value.y };
    }
    if (value.kind === 'rectangle') {
      assertKeys(value, ['kind', 'x', 'y', 'width', 'height'], '矩形标记');
      if (!unit(value.x) || !unit(value.y) || !unit(value.width) || !unit(value.height)) throw new Error('矩形标记必须使用归一化坐标。');
      if (value.width === 0 || value.height === 0 || value.x + value.width > 1 || value.y + value.height > 1) throw new Error('矩形标记必须位于图片内且有面积。');
      return { kind: 'rectangle', x: value.x, y: value.y, width: value.width, height: value.height };
    }
    if (value.kind === 'arrow') {
      assertKeys(value, ['kind', 'from', 'to'], '箭头标记');
      var from = normalizedPoint(value.from, '箭头起点');
      var to = normalizedPoint(value.to, '箭头终点');
      if (from.x === to.x && from.y === to.y) throw new Error('箭头标记需要两个不同端点。');
      return { kind: 'arrow', from: from, to: to };
    }
    if (value.kind === 'freehand') {
      assertKeys(value, ['kind', 'points'], '自由画笔');
      if (!Array.isArray(value.points) || value.points.length < 2 || value.points.length > 2048) throw new Error('自由画笔需要 2 至 2048 个点。');
      var points = value.points.map(function (point, index) {
        return normalizedPoint(point, '自由画笔点 ' + String(index + 1));
      });
      if (points.every(function (point) { return point.x === points[0].x && point.y === points[0].y; })) throw new Error('自由画笔需要不同的点。');
      return { kind: 'freehand', points: points };
    }
    throw new Error('图片标记类型不受支持。');
  }


  function valid(anchor, block, snapshotId) {
    if (!block || block.kind !== 'image' || anchor.snapshot_id !== snapshotId || anchor.resource_id !== block.resource_id || anchor.exact_quote !== block.text) return false;
    try {
      assertKeys(anchor, ['kind', 'snapshot_id', 'block_id', 'exact_quote', 'prefix', 'suffix', 'resource_id', 'mark'], '图片批注');
      normalizeMark(anchor.mark);
      return typeof anchor.prefix === 'string' && typeof anchor.suffix === 'string';
    } catch (_) { return false; }
  }

  function describeAnchor(anchor) {
    var label = anchor && anchor.mark && SHAPE_LABEL[anchor.mark.kind] || '图片';
    return label + '标记';
  }


  function makeSvg(tag, className) {
    var element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (className) element.setAttribute('class', className);
    return element;
  }

  function toolButton(label, title, className, run) {
    var control = el('button', className || '', label);
    control.type = 'button';
    control.title = title;
    control.setAttribute('aria-label', title);
    control.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      run();
    });
    return control;
  }

  function normalizedPointFromEvent(entry, event) {
    var rect = entry.svg.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height))),
    };
  }

  function pixelPoint(entry, point) {
    return { x: point.x * entry.width, y: point.y * entry.height };
  }


  function commentById(entry, id) {
    return STATE.comments.find(function (comment) {
      return comment.comment_id === id && comment.anchor.kind === 'image' && comment.anchor.block_id === entry.block.id;
    });
  }

  function arrowHead(from, to) {
    var dx = to.x - from.x, dy = to.y - from.y;
    var distance = Math.hypot(dx, dy);
    if (distance < 1) return '';
    var length = Math.min(14, distance * 0.45), spread = 6;
    var ux = dx / distance, uy = dy / distance;
    var baseX = to.x - ux * length, baseY = to.y - uy * length;
    return [[to.x, to.y], [baseX - uy * spread, baseY + ux * spread], [baseX + uy * spread, baseY - ux * spread]];
  }

  function renderShape(group, entry, mark) {
    if (mark.kind === 'point') {
      var point = pixelPoint(entry, mark);
      var halo = makeSvg('circle', 'image-mark-shape-hit');
      halo.setAttribute('cx', String(point.x)); halo.setAttribute('cy', String(point.y)); halo.setAttribute('r', '14');
      var dot = makeSvg('circle', 'image-mark-shape-line');
      dot.setAttribute('cx', String(point.x)); dot.setAttribute('cy', String(point.y)); dot.setAttribute('r', '6');
      group.append(halo, dot);
      return;
    }
    if (mark.kind === 'rectangle') {
      var x = mark.x * entry.width, y = mark.y * entry.height;
      var width = mark.width * entry.width, height = mark.height * entry.height;
      var hit = makeSvg('rect', 'image-mark-shape-hit');
      hit.setAttribute('x', String(x)); hit.setAttribute('y', String(y)); hit.setAttribute('width', String(width)); hit.setAttribute('height', String(height));
      var rect = makeSvg('rect', 'image-mark-shape-line');
      rect.setAttribute('x', String(x)); rect.setAttribute('y', String(y)); rect.setAttribute('width', String(width)); rect.setAttribute('height', String(height));
      group.append(hit, rect);
      return;
    }
    if (mark.kind === 'arrow') {
      var from = pixelPoint(entry, mark.from), to = pixelPoint(entry, mark.to);
      var lineHit = makeSvg('line', 'image-mark-shape-hit image-mark-line-hit');
      lineHit.setAttribute('x1', String(from.x)); lineHit.setAttribute('y1', String(from.y)); lineHit.setAttribute('x2', String(to.x)); lineHit.setAttribute('y2', String(to.y));
      var line = makeSvg('line', 'image-mark-shape-line');
      line.setAttribute('x1', String(from.x)); line.setAttribute('y1', String(from.y)); line.setAttribute('x2', String(to.x)); line.setAttribute('y2', String(to.y));
      var headPoints = arrowHead(from, to);
      if (headPoints) {
        var headHit = makeSvg('polygon', 'image-mark-shape-hit');
        headHit.setAttribute('points', headPoints.map(function (point) { return point.join(','); }).join(' '));
        var head = makeSvg('polygon', 'image-mark-shape-line');
        head.setAttribute('points', headHit.getAttribute('points'));
        group.append(lineHit, headHit, line, head);
      } else group.append(lineHit, line);
      return;
    }
    var points = mark.points.map(function (point) { return pixelPoint(entry, point); });
    var polylineHit = makeSvg('polyline', 'image-mark-shape-hit image-mark-line-hit');
    polylineHit.setAttribute('points', points.map(function (point) { return point.x + ',' + point.y; }).join(' '));
    var polyline = makeSvg('polyline', 'image-mark-shape-line');
    polyline.setAttribute('points', polylineHit.getAttribute('points'));
    group.append(polylineHit, polyline);
  }

  function markBounds(mark) {
    if (mark.kind === 'point') return { x: mark.x, y: mark.y, width: 0, height: 0 };
    if (mark.kind === 'rectangle') return { x: mark.x, y: mark.y, width: mark.width, height: mark.height };
    if (mark.kind === 'arrow') return { x: Math.min(mark.from.x, mark.to.x), y: Math.min(mark.from.y, mark.to.y), width: Math.abs(mark.to.x - mark.from.x), height: Math.abs(mark.to.y - mark.from.y) };
    var xs = mark.points.map(function (point) { return point.x; }), ys = mark.points.map(function (point) { return point.y; });
    return { x: Math.min.apply(null, xs), y: Math.min.apply(null, ys), width: Math.max.apply(null, xs) - Math.min.apply(null, xs), height: Math.max.apply(null, ys) - Math.min.apply(null, ys) };
  }

  function addHandle(entry, group, id, point, label) {
    var handle = makeSvg('circle', 'image-mark-handle');
    handle.setAttribute('cx', String(point.x * entry.width)); handle.setAttribute('cy', String(point.y * entry.height)); handle.setAttribute('r', '6');
    handle.setAttribute('data-image-handle', id);
    handle.setAttribute('aria-label', label);
    group.append(handle);
  }

  function renderSelection(entry, mark) {
    if (!mark) return;
    var group = makeSvg('g', 'image-mark-selection');
    if (mark.kind === 'point') {
      addHandle(entry, group, 'move', mark, '移动点标记');
    } else if (mark.kind === 'rectangle') {
      addHandle(entry, group, 'nw', { x: mark.x, y: mark.y }, '缩放左上方');
      addHandle(entry, group, 'ne', { x: mark.x + mark.width, y: mark.y }, '缩放右上方');
      addHandle(entry, group, 'sw', { x: mark.x, y: mark.y + mark.height }, '缩放左下方');
      addHandle(entry, group, 'se', { x: mark.x + mark.width, y: mark.y + mark.height }, '缩放右下方');
    } else if (mark.kind === 'arrow') {
      addHandle(entry, group, 'from', mark.from, '移动箭头起点');
      addHandle(entry, group, 'to', mark.to, '移动箭头终点');
    } else {
      var bounds = markBounds(mark);
      addHandle(entry, group, 'nw', { x: bounds.x, y: bounds.y }, '缩放自由画笔');
      addHandle(entry, group, 'ne', { x: bounds.x + bounds.width, y: bounds.y }, '缩放自由画笔');
      addHandle(entry, group, 'sw', { x: bounds.x, y: bounds.y + bounds.height }, '缩放自由画笔');
      addHandle(entry, group, 'se', { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, '缩放自由画笔');
    }
    entry.svg.append(group);
  }

  function drawMark(entry, id, mark, active, label) {
    var group = makeSvg('g', 'image-mark-shape' + (active ? ' is-active' : ''));
    group.setAttribute('data-image-mark-id', id);
    group.setAttribute('data-mark-kind', mark.kind);
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', label);
    renderShape(group, entry, mark);
    entry.svg.append(group);
  }


  function render(entry) {
    entry.svg.replaceChildren();
    STATE.comments.forEach(function (comment) {
      var anchor = comment.anchor;
      if (anchor.kind !== 'image' || anchor.block_id !== entry.block.id) return;
      var mark = entry.drag && entry.drag.id === comment.comment_id ? entry.drag.mark : anchor.mark;
      drawMark(entry, comment.comment_id, mark, comment.comment_id === entry.selectedId, comment.body + ' · ' + SHAPE_LABEL[mark.kind]);
      if (comment.comment_id === entry.selectedId) renderSelection(entry, mark);
    });
    var draft = entry.drag && entry.drag.mode === 'draw' ? entry.drag.mark : entry.draft;
    if (draft) drawMark(entry, '__draft', draft, true, '正在绘制' + SHAPE_LABEL[draft.kind]);
    entry.surface.classList.toggle('is-drawing', !!entry.activeTool);
    renderTools(entry);
  }

  function renderTools(entry) {
    entry.toolButtons.forEach(function (button) {
      var selected = button.dataset.imageTool === entry.activeTool;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    var active = entry.selectedId && commentById(entry, entry.selectedId);
    entry.redraw.hidden = !active;
    entry.remove.hidden = !active;
    entry.redraw.disabled = !active;
    entry.remove.disabled = !active;
  }

  function measure(entry) {
    if (!entry.image || !entry.image.isConnected) return;
    var rect = entry.image.getBoundingClientRect();
    entry.width = Math.max(0, rect.width);
    entry.height = Math.max(0, rect.height);
    entry.svg.setAttribute('viewBox', '0 0 ' + entry.width + ' ' + entry.height);
    entry.svg.setAttribute('width', String(entry.width));
    entry.svg.setAttribute('height', String(entry.height));
    render(entry);
  }

  function beginDraw(entry, point) {
    var tool = entry.activeTool;
    if (!tool) return;
    var mark;
    if (tool === 'point') mark = { kind: 'point', x: point.x, y: point.y };
    else if (tool === 'rectangle') mark = { kind: 'rectangle', x: point.x, y: point.y, width: 0, height: 0 };
    else if (tool === 'arrow') mark = { kind: 'arrow', from: point, to: { x: point.x, y: point.y } };
    else mark = { kind: 'freehand', points: [point, { x: point.x, y: point.y }] };
    entry.drag = { mode: 'draw', tool: tool, start: point, mark: mark, redrawId: entry.redrawId };
    render(entry);
  }


  function beginModify(entry, id, point, handle) {
    var comment = commentById(entry, id);
    if (!comment) return;
    var mark = comment.anchor.mark;
    entry.selectedId = id;
    entry.drag = { mode: 'modify', id: id, start: point, original: mark, mark: mark, handle: handle, bounds: markBounds(mark) };
    render(entry);
  }

  function updateDraft(entry, point) {
    var drag = entry.drag;
    if (!drag || drag.mode !== 'draw') return;
    var dx = Math.abs(point.x - drag.start.x), dy = Math.abs(point.y - drag.start.y);
    if (!drag.moved && dx + dy < 0.004) return;
    drag.moved = true;
    if (drag.tool === 'rectangle') {
      drag.mark = { kind: 'rectangle', x: Math.min(drag.start.x, point.x), y: Math.min(drag.start.y, point.y), width: Math.abs(point.x - drag.start.x), height: Math.abs(point.y - drag.start.y) };
    } else if (drag.tool === 'arrow') {
      drag.mark = { kind: 'arrow', from: drag.start, to: point };
    } else if (drag.tool === 'freehand') {
      var last = drag.mark.points[drag.mark.points.length - 1];
      if (Math.hypot((point.x - last.x) * entry.width, (point.y - last.y) * entry.height) >= 2) {
        drag.mark.points.push(point);
        if (drag.mark.points.length > 2048) drag.mark.points.splice(1, 1);
      }
    }
  }

  function moveMark(mark, dx, dy) {
    var bounds = markBounds(mark);
    dx = Math.max(-bounds.x, Math.min(1 - bounds.x - bounds.width, dx));
    dy = Math.max(-bounds.y, Math.min(1 - bounds.y - bounds.height, dy));
    if (mark.kind === 'point') { mark.x += dx; mark.y += dy; }
    else if (mark.kind === 'rectangle') { mark.x += dx; mark.y += dy; }
    else if (mark.kind === 'arrow') { mark.from.x += dx; mark.from.y += dy; mark.to.x += dx; mark.to.y += dy; }
    else mark.points.forEach(function (point) { point.x += dx; point.y += dy; });
    return mark;
  }

  function resizeRectangle(mark, handle, point) {
    var left = mark.x, right = mark.x + mark.width, top = mark.y, bottom = mark.y + mark.height;
    if (handle.indexOf('w') !== -1) left = Math.min(point.x, right - 0.002);
    if (handle.indexOf('e') !== -1) right = Math.max(point.x, left + 0.002);
    if (handle.indexOf('n') !== -1) top = Math.min(point.y, bottom - 0.002);
    if (handle.indexOf('s') !== -1) bottom = Math.max(point.y, top + 0.002);
    left = Math.max(0, left); right = Math.min(1, right); top = Math.max(0, top); bottom = Math.min(1, bottom);
    return { kind: 'rectangle', x: left, y: top, width: right - left, height: bottom - top };
  }

  function resizeFreehand(mark, originalBounds, handle, point) {
    var anchorX = handle.indexOf('w') !== -1 ? originalBounds.x + originalBounds.width : originalBounds.x;
    var anchorY = handle.indexOf('n') !== -1 ? originalBounds.y + originalBounds.height : originalBounds.y;
    var nextWidth = Math.max(0.002, Math.abs(point.x - anchorX));
    var nextHeight = Math.max(0.002, Math.abs(point.y - anchorY));
    var left = Math.min(anchorX, point.x), top = Math.min(anchorY, point.y);
    left = Math.max(0, Math.min(1 - nextWidth, left)); top = Math.max(0, Math.min(1 - nextHeight, top));
    var sourceWidth = Math.max(0.002, originalBounds.width), sourceHeight = Math.max(0.002, originalBounds.height);
    return { kind: 'freehand', points: mark.points.map(function (source) {
      return { x: left + (source.x - originalBounds.x) / sourceWidth * nextWidth, y: top + (source.y - originalBounds.y) / sourceHeight * nextHeight };
    }) };
  }

  function transformedMark(drag, point) {
    var dx = point.x - drag.start.x, dy = point.y - drag.start.y;
    var original = structuredClone(drag.original);
    if (!drag.handle) return moveMark(original, dx, dy);
    if (original.kind === 'point') { original.x = point.x; original.y = point.y; return original; }
    if (original.kind === 'rectangle') return resizeRectangle(original, drag.handle, point);
    if (original.kind === 'arrow') {
      var endpoint = drag.handle === 'from' ? 'from' : 'to';
      original[endpoint] = point;
      return original;
    }
    return resizeFreehand(original, drag.bounds, drag.handle, point);
  }

  function updateModify(entry, point) {
    var drag = entry.drag;
    if (!drag || drag.mode !== 'modify') return;
    var pixels = Math.hypot((point.x - drag.start.x) * entry.width, (point.y - drag.start.y) * entry.height);
    if (!drag.moved && pixels < 3) return;
    drag.moved = true;

    drag.mark = transformedMark(drag, point);
  }

  function pointerDown(entry, event) {
    if (event.button !== 0 || entry.drag) return;
    var point = normalizedPointFromEvent(entry, event);
    var handle = event.target.closest('[data-image-handle]');
    var shape = event.target.closest('[data-image-mark-id]');
    if (entry.activeTool) beginDraw(entry, point);
    else if (handle) beginModify(entry, entry.selectedId, point, handle.dataset.imageHandle);
    else if (shape) beginModify(entry, shape.dataset.imageMarkId, point, null);
    else { entry.selectedId = null; render(entry); return; }
    event.preventDefault();
    entry.pointer = event.pointerId;
    if (event.isTrusted) entry.surface.setPointerCapture(event.pointerId);
  }

  function pointerMove(entry, event) {
    if (!entry.drag || entry.pointer !== event.pointerId) return;
    var point = normalizedPointFromEvent(entry, event);
    if (entry.drag.mode === 'draw') updateDraft(entry, point);
    else updateModify(entry, point);
    if (!entry.frame) entry.frame = requestAnimationFrame(function () {
      entry.frame = null;
      if (entry.drag) render(entry);
    });
  }

  function pointerUp(entry, event) {
    if (!entry.drag || entry.pointer !== event.pointerId) return;
    pointerMove(entry, event);
    var drag = entry.drag;
    entry.drag = null;
    entry.activeTool = null;
    entry.redrawId = null;
    if (drag.id && !drag.moved) {
      activate(drag.id, true);
      return;
    }
    var mark;
    try { mark = normalizeMark(drag.mark); }
    catch (_) { render(entry); return; }
    var comment = commentById(entry, drag.id || drag.redrawId);
    if (comment) {
      remember();
      comment.anchor.mark = mark;
      entry.selectedId = comment.comment_id;
      save();
      render(entry);
    } else {
      entry.draft = mark;
      render(entry);
      var anchor = makeWholeAnchor(entry.block, STATE.workspace.snapshot_id);
      anchor.kind = 'image';
      anchor.mark = mark;
      commitComment(anchor);
      save();
    }
  }

  function mount(wrap, block, selectedId) {
    destroy();
    var image = wrap.querySelector('img');
    var stage = el('div', 'image-mark-stage');
    image.replaceWith(stage);
    stage.append(image);
    var surface = el('div', 'image-mark-surface');
    surface.tabIndex = 0;
    surface.setAttribute('role', 'group');
    surface.setAttribute('aria-label', '图片标记工具');
    var svg = makeSvg('svg', 'image-mark-svg');
    svg.setAttribute('aria-hidden', 'false');
    surface.append(svg);
    var tools = el('div', 'image-mark-tools');
    wrap.before(tools);
    stage.append(surface);

    var entry = current = {
      block: block, stage: stage, image: image, surface: surface, svg: svg,
      tools: tools, toolButtons: [], selectedId: selectedId, width: 0, height: 0,
    };
    TOOLS.forEach(function (item) {
      var control = toolButton(item.label, item.title, 'image-mark-tool', function () {
        entry.activeTool = entry.activeTool === item.kind ? null : item.kind;
        entry.redrawId = null;
        render(entry);
      });
      control.dataset.imageTool = item.kind;
      entry.toolButtons.push(control);
      tools.append(control);
    });

    tools.append(toolButton('缩放', '切换大图', 'image-mark-action', function () { image.classList.toggle('large'); }));
    entry.redraw = toolButton('重绘', '重绘选中的图片标记', 'image-mark-action', function () {
      var comment = commentById(entry, entry.selectedId);
      if (comment) { entry.activeTool = comment.anchor.mark.kind; entry.redrawId = entry.selectedId; render(entry); }
    });
    entry.remove = toolButton('删除', '删除选中的图片标记', 'image-mark-action image-mark-danger', function () {
      removeComment(entry.selectedId);
    });
    tools.append(entry.redraw, entry.remove,
      toolButton('↶', '撤销', 'image-mark-action', function () { restore(undos, redos); }),
      toolButton('↷', '重做', 'image-mark-action', function () { restore(redos, undos); }));
    surface.addEventListener('pointerdown', function (event) { pointerDown(entry, event); });
    surface.addEventListener('pointermove', function (event) { pointerMove(entry, event); });
    surface.addEventListener('pointerup', function (event) { pointerUp(entry, event); });
    surface.addEventListener('pointercancel', function () { entry.drag = null; render(entry); });

    surface.addEventListener('keydown', function (event) {
      var shape = event.target.closest('[data-image-mark-id]');
      if (shape && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        activate(shape.dataset.imageMarkId, true);
      }
    });
    entry.observer = new ResizeObserver(function () { measure(entry); });
    entry.observer.observe(image);
    measure(entry);
  }

  function destroy() {
    if (!current) return;
    current.observer.disconnect();
    current.tools.remove();
    current = null;
  }

  function refresh(id, draft) {
    if (!current) return;
    current.selectedId = id;
    current.draft = draft;
    render(current);
  }
  return { valid: valid, describe: describeAnchor, mount: mount, refresh: refresh, destroy: destroy };
})();
