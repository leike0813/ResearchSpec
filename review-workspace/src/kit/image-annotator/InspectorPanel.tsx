import { Crosshair, Eye, EyeOff, Layers, MessageCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  describeSpatialRegion,
  flattenMarkPrimitives,
  IMAGE_COLOR_LABELS,
  IMAGE_INTENT_DEFAULT_COLOR,
  IMAGE_INTENT_LABELS,
  IMAGE_MARK_COLORS,
  IMAGE_MARK_INTENTS,
  IMAGE_MARK_LINE_STYLES,
  IMAGE_MARK_STROKE_WIDTHS,
  IMAGE_SHAPE_LABELS,
  markIntent,
  markPrimaryColor,
  MAX_CALLOUT_TEXT_LENGTH,
  MAX_GROUP_MARKS,
  MAX_MARK_LABEL_LENGTH,
} from "../../core/image-mark-math";
import type {
  ImageMark,
  ImageMarkColor,
  ImageMarkIntent,
  ImageMarkLineStyle,
  ImageMarkPrimitive,
  ImageMarkStrokeWidth,
  UserComment,
} from "../../core/types";

interface InspectorPanelProps {
  comments: readonly UserComment[];
  selectedComment: UserComment | null;
  selectedSubIndex: number;
  pendingMark: ImageMark | null;
  appendingMode: boolean;
  draftBody: string;
  bodyInputRef: React.RefObject<HTMLTextAreaElement | null>;
  naturalSize: { width: number; height: number };
  hiddenIds: ReadonlySet<string>;
  canDiscuss: boolean;
  onSelectComment(commentId: string): void;
  onSelectSubIndex(index: number): void;
  onDraftBodyChange(next: string): void;
  onCommitEditor(): void;
  onCancelPending(): void;
  onUpdateActiveMark(next: ImageMark): void;
  onStartAppendShape(): void;
  onCancelAppendShape(): void;
  onRedrawSelected(): void;
  onDeleteSelected(): void;
  onFocusComment(comment: UserComment): void;
  onToggleHidden(commentId: string): void;
  onDiscussComment?: (comment: UserComment) => void;
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const STROKE_LABELS: Record<ImageMarkStrokeWidth, string> = { thin: "细", medium: "中", thick: "粗" };
const LINE_STYLE_LABELS: Record<ImageMarkLineStyle, string> = { solid: "实线", dashed: "虚线" };

function patchMarkAt(
  mark: ImageMark,
  subIndex: number,
  updater: (prim: ImageMarkPrimitive) => ImageMarkPrimitive,
): ImageMark {
  if (mark.kind !== "group") return updater(mark);
  const clamped = Math.max(0, Math.min(mark.marks.length - 1, subIndex));
  return {
    ...mark,
    marks: mark.marks.map((item, idx) => (idx === clamped ? updater(item) : item)),
  };
}

function removeSubMarkAt(mark: ImageMark, subIndex: number): ImageMark | null {
  if (mark.kind !== "group") return null;
  const remaining = mark.marks.filter((_, idx) => idx !== subIndex);
  if (remaining.length === 0) return null;
  if (remaining.length === 1) {
    const only = remaining[0]!;
    return {
      ...only,
      ...(mark.label && !only.label ? { label: mark.label } : {}),
      ...(mark.intent && !only.intent ? { intent: mark.intent } : {}),
    };
  }
  return { ...mark, marks: remaining };
}

export function InspectorPanel({
  comments,
  selectedComment,
  selectedSubIndex,
  pendingMark,
  appendingMode,
  draftBody,
  bodyInputRef,
  naturalSize,
  hiddenIds,
  canDiscuss,
  onSelectComment,
  onSelectSubIndex,
  onDraftBodyChange,
  onCommitEditor,
  onCancelPending,
  onUpdateActiveMark,
  onStartAppendShape,
  onCancelAppendShape,
  onRedrawSelected,
  onDeleteSelected,
  onFocusComment,
  onToggleHidden,
  onDiscussComment,
}: InspectorPanelProps) {
  const activeMark: ImageMark | null = pendingMark
    ?? (selectedComment?.anchor.kind === "image" ? selectedComment.anchor.mark : null);
  const primitives = activeMark ? flattenMarkPrimitives(activeMark) : [];
  const safeSubIdx = primitives.length > 0 ? Math.min(selectedSubIndex, primitives.length - 1) : 0;
  const activePrim = primitives[safeSubIdx] ?? null;
  const currentIntent = activeMark ? markIntent(activeMark) : undefined;
  const currentColor: ImageMarkColor = activePrim?.style?.color
    ?? (activePrim?.intent ? IMAGE_INTENT_DEFAULT_COLOR[activePrim.intent] : undefined)
    ?? (activeMark ? markPrimaryColor(activeMark) : undefined)
    ?? "red";
  const currentStroke: ImageMarkStrokeWidth = activePrim?.style?.stroke_width ?? "medium";
  const currentLineStyle: ImageMarkLineStyle = activePrim?.style?.line_style ?? "solid";
  const spatial = activeMark ? describeSpatialRegion(activeMark, naturalSize.width > 0 ? naturalSize : null) : null;

  const updateIntent = (intent: ImageMarkIntent) => {
    if (!activeMark) return;
    const nextColor = IMAGE_INTENT_DEFAULT_COLOR[intent];
    if (activeMark.kind === "group") {
      onUpdateActiveMark({
        ...activeMark,
        intent,
        marks: activeMark.marks.map((item) => ({
          ...item,
          style: { ...item.style, color: nextColor },
        })),
      });
    } else {
      onUpdateActiveMark({
        ...activeMark,
        intent,
        style: { ...activeMark.style, color: nextColor },
      });
    }
  };

  const updateLabel = (value: string) => {
    if (!activeMark) return;
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      const next = { ...activeMark };
      delete next.label;
      onUpdateActiveMark(next);
    } else {
      onUpdateActiveMark({ ...activeMark, label: value.slice(0, MAX_MARK_LABEL_LENGTH) });
    }
  };

  const updateStyle = (patch: Partial<NonNullable<ImageMarkPrimitive["style"]>>) => {
    if (!activeMark) return;
    onUpdateActiveMark(
      patchMarkAt(activeMark, safeSubIdx, (prim) => ({
        ...prim,
        style: { ...prim.style, ...patch },
      })),
    );
  };

  return (
    <div className="img-wb-side">
      <div className="img-wb-side-head">
        <span className="rs-row" style={{ gap: "6px" }}>
          <Layers size={14} aria-hidden="true" />
          <span>图片标注图层</span>
        </span>
        <span className="badge badge-muted">{comments.length}</span>
      </div>

      {activeMark && (
        <div className="img-wb-side-editor">
          <div className="rs-row" style={{ justifyContent: "space-between", gap: "6px" }}>
            <span className="badge badge-user">
              {pendingMark
                ? `新建 · ${IMAGE_SHAPE_LABELS[pendingMark.kind]}${primitives.length > 1 ? ` (${String(primitives.length)})` : ""}`
                : `${selectedComment?.comment_id ?? ""} · ${IMAGE_SHAPE_LABELS[activeMark.kind]}${primitives.length > 1 ? ` (${String(primitives.length)})` : ""}`}
            </span>
            <div className="rs-row" style={{ gap: "4px" }}>
              {selectedComment && !pendingMark && canDiscuss && onDiscussComment && (
                <button
                  type="button"
                  className="btn btn-surface btn-xs"
                  title="向 Agent 讨论此图片标注"
                  onClick={() => onDiscussComment(selectedComment)}
                >
                  <MessageCircle size={12} />
                  <span>讨论</span>
                </button>
              )}
              {selectedComment && !pendingMark && (
                <>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    title="重绘当前图形"
                    aria-label="重绘当前图形"
                    onClick={onRedrawSelected}
                  >
                    <RotateCcw size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs img-wb-danger-btn"
                    title="删除此批注"
                    aria-label="删除此批注"
                    onClick={onDeleteSelected}
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="img-wb-prop-row" role="group" aria-label="批注意图分类">
            {IMAGE_MARK_INTENTS.map((intent) => (
              <button
                key={intent}
                type="button"
                className={`img-wb-chip${currentIntent === intent ? " is-active" : ""}`}
                data-mark-color={IMAGE_INTENT_DEFAULT_COLOR[intent]}
                aria-pressed={currentIntent === intent}
                onClick={() => updateIntent(intent)}
              >
                {IMAGE_INTENT_LABELS[intent]}
              </button>
            ))}
          </div>

          <div className="img-wb-prop-row" style={{ justifyContent: "space-between" }}>
            <div className="rs-row" style={{ gap: "4px" }} role="group" aria-label="标注颜色">
              {IMAGE_MARK_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`img-wb-color-dot${currentColor === color ? " is-active" : ""}`}
                  data-mark-color={color}
                  aria-label={`颜色：${IMAGE_COLOR_LABELS[color]}`}
                  aria-pressed={currentColor === color}
                  title={IMAGE_COLOR_LABELS[color]}
                  onClick={() => updateStyle({ color })}
                />
              ))}
            </div>
            <div className="rs-row" style={{ gap: "3px" }}>
              {IMAGE_MARK_STROKE_WIDTHS.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className={`img-wb-mini-pill${currentStroke === sw ? " is-active" : ""}`}
                  onClick={() => updateStyle({ stroke_width: sw })}
                >
                  {STROKE_LABELS[sw]}
                </button>
              ))}
              {IMAGE_MARK_LINE_STYLES.map((ls) => (
                <button
                  key={ls}
                  type="button"
                  className={`img-wb-mini-pill${currentLineStyle === ls ? " is-active" : ""}`}
                  onClick={() => updateStyle({ line_style: ls })}
                >
                  {LINE_STYLE_LABELS[ls]}
                </button>
              ))}
            </div>
          </div>

          {activePrim?.kind === "arrow" && (
            <label className="img-wb-check-row">
              <input
                type="checkbox"
                checked={Boolean(activePrim.double_headed)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  onUpdateActiveMark(
                    patchMarkAt(activeMark, safeSubIdx, (prim) => {
                      if (prim.kind !== "arrow") return prim;
                      const next = { ...prim };
                      if (checked) next.double_headed = true;
                      else delete next.double_headed;
                      return next;
                    }),
                  );
                }}
              />
              <span>双向箭头</span>
            </label>
          )}

          {activePrim?.kind === "callout" && (
            <input
              type="text"
              className="img-wb-input"
              aria-label="引出标签画布文字"
              maxLength={MAX_CALLOUT_TEXT_LENGTH}
              placeholder="画布引出标签文字…"
              value={activePrim.text}
              onChange={(event) => {
                const value = event.target.value;
                if (!value.trim()) return;
                onUpdateActiveMark(
                  patchMarkAt(activeMark, safeSubIdx, (prim) =>
                    prim.kind === "callout" ? { ...prim, text: value.slice(0, MAX_CALLOUT_TEXT_LENGTH) } : prim,
                  ),
                );
              }}
            />
          )}

          <input
            type="text"
            className="img-wb-input"
            aria-label="标记短标签（可选）"
            maxLength={MAX_MARK_LABEL_LENGTH}
            placeholder="可选短标签（如：子图A / 缺误差棒）"
            value={activeMark.label ?? ""}
            onChange={(event) => updateLabel(event.target.value)}
          />

          <div className="img-wb-compound-bar">
            <div className="rs-row" style={{ justifyContent: "space-between", gap: "6px" }}>
              <span className="rs-meta">
                图形构成 ({primitives.length}/{MAX_GROUP_MARKS})
              </span>
              {primitives.length < MAX_GROUP_MARKS && (
                appendingMode ? (
                  <button type="button" className="btn btn-secondary btn-xs" onClick={onCancelAppendShape}>
                    取消追加
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-surface btn-xs"
                    data-image-append-shape=""
                    title="在同一条批注中追加第二个或多个图形"
                    onClick={onStartAppendShape}
                  >
                    <Plus size={12} />
                    <span>追加图形</span>
                  </button>
                )
              )}
            </div>
            {primitives.length > 1 && (
              <div className="img-wb-sub-list">
                {primitives.map((prim, idx) => (
                  <div
                    key={idx}
                    className={`img-wb-sub-chip${idx === safeSubIdx ? " is-active" : ""}`}
                    onClick={() => onSelectSubIndex(idx)}
                  >
                    <span>
                      {LETTERS[idx] ?? String(idx + 1)} · {IMAGE_SHAPE_LABELS[prim.kind]}
                    </span>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label={`移除子图形 ${LETTERS[idx] ?? String(idx + 1)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        const next = removeSubMarkAt(activeMark, idx);
                        if (next) {
                          onUpdateActiveMark(next);
                          onSelectSubIndex(Math.max(0, idx - 1));
                        }
                      }}
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {spatial && (
            <div className="img-wb-spatial-meta" title={spatial.summary_zh}>
              <span>{spatial.region_9grid.zh}</span>
              {spatial.bounds_px && (
                <span>
                  [{spatial.bounds_px.x},{spatial.bounds_px.y}–{spatial.bounds_px.x + spatial.bounds_px.width},
                  {spatial.bounds_px.y + spatial.bounds_px.height}px]
                </span>
              )}
              {spatial.area_ratio >= 0.001 && <span>{(spatial.area_ratio * 100).toFixed(1)}%</span>}
            </div>
          )}

          <textarea
            ref={bodyInputRef}
            id="image-mark-body"
            aria-label="图片标记批注正文"
            placeholder="输入给 Agent 的图像审阅意见（Ctrl/⌘+Enter 保存）…"
            rows={3}
            value={draftBody}
            onChange={(event) => onDraftBodyChange(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onCommitEditor();
              }
            }}
          />
          <div className="rs-row" style={{ justifyContent: "flex-end", gap: "6px" }}>
            {pendingMark && (
              <button type="button" className="btn btn-secondary btn-xs" onClick={onCancelPending}>
                取消
              </button>
            )}
            <button
              type="button"
              id="image-mark-confirm"
              className="btn btn-primary btn-xs"
              disabled={!draftBody.trim()}
              onClick={onCommitEditor}
            >
              {pendingMark ? "保存标记" : "更新内容"}
            </button>
          </div>
        </div>
      )}

      <div className="img-wb-side-list">
        {comments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">尚无图像标注</div>
            <div className="empty-state-desc">
              选择上方点、矩形、椭圆、多边形、箭头、直线、画笔、荧光笔或引出标签工具直接在画布上标注。
            </div>
          </div>
        ) : (
          comments.map((comment, idx) => {
            if (comment.anchor.kind !== "image") return null;
            const mark = comment.anchor.mark;
            const color = markPrimaryColor(mark) ?? "red";
            const intent = markIntent(mark);
            const prims = flattenMarkPrimitives(mark);
            const hidden = hiddenIds.has(comment.comment_id);
            const region = describeSpatialRegion(mark).region_9grid.zh;
            return (
              <div
                key={comment.comment_id}
                className={`img-wb-item${comment.comment_id === selectedComment?.comment_id && !pendingMark ? " is-active" : ""}${hidden ? " is-hidden" : ""}`}
                onClick={() => onSelectComment(comment.comment_id)}
              >
                <div className="rs-row" style={{ justifyContent: "space-between", gap: "6px" }}>
                  <div className="rs-row" style={{ gap: "5px", minWidth: 0 }}>
                    <span className="img-wb-item-dot" data-mark-color={color} />
                    <span className="badge badge-user">
                      #{idx + 1} · {IMAGE_SHAPE_LABELS[mark.kind]}
                      {prims.length > 1 ? `(${String(prims.length)})` : ""}
                    </span>
                    {intent && <span className="rs-meta">{IMAGE_INTENT_LABELS[intent]}</span>}
                  </div>
                  <div className="rs-row" style={{ gap: "2px" }}>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      title="聚焦到此标注"
                      aria-label={`聚焦到标注 #${String(idx + 1)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onFocusComment(comment);
                      }}
                    >
                      <Crosshair size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      title={hidden ? "显示此标注" : "隐藏此标注"}
                      aria-label={hidden ? `显示标注 #${String(idx + 1)}` : `隐藏标注 #${String(idx + 1)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleHidden(comment.comment_id);
                      }}
                    >
                      {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                  </div>
                </div>
                <div className="rs-meta">
                  {region}
                  {mark.label ? ` · 「${mark.label}」` : ""} · {comment.comment_id}
                </div>
                <div className="img-wb-item-body">{comment.body}</div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
