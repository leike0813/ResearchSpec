import * as Tooltip from "@radix-ui/react-tooltip";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  Keyboard,
  ListTree,
  Lock,
  PanelLeft,
  PanelRight,
  Redo2,
  Send,
  Undo2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { isFlowInlineAtomic, makeFlowTextAnchor } from "../../core/flow-anchor";
import { isCommentBlocked, isCommentUnlocated } from "../../core/revision-master-contract";
import { copyTextToClipboard, scrollIntoContainer } from "../../core/storage";
import type { RMStage, TextAnchor, WholeAnchor } from "../../core/types";
import { BrandMark } from "../../kit/BrandMark";
import { FloatingComposer } from "../../kit/FloatingComposer";
import { FloatingSelectionBar } from "../../kit/FloatingSelectionBar";
import { ResizableWorkspace } from "../../kit/ResizableWorkspace";
import { ShortcutsDialog, type ShortcutEntry } from "../../kit/ShortcutsDialog";
import { ThemeSwitcher } from "../../kit/ThemeSwitcher";
import { notifyToast } from "../../kit/toast";
import { ToastViewport } from "../../kit/ToastViewport";
import { TooltipButton } from "../../kit/TooltipButton";
import { FeedbackRail } from "./FeedbackRail";
import { shortCommentLabel } from "./labels";
import { LeftRail } from "./LeftRail";
import { StagesView } from "./StagesView";
import { resolveScopeForStage, useRMStore } from "./store";
import { TraceAndReading } from "./TraceAndReading";

const STAGE_DEFS: ReadonlyArray<{ id: RMStage; num: string; short: string }> = [
  { id: "coverage", num: "01", short: "覆盖" },
  { id: "board", num: "02", short: "工作板" },
  { id: "strategy", num: "03", short: "策略" },
  { id: "round", num: "04", short: "本轮" },
];

const RM_SHORTCUTS: readonly ShortcutEntry[] = [
  { action: "撤销 / 重做反馈修改", keys: "⌘Z / ⇧⌘Z" },
  { action: "保存就地批注", keys: "⌘Enter" },
  { action: "关闭浮层或取消选区", keys: "Esc" },
  { action: "显示快捷键说明", keys: "?" },
];

export function App() {
  const workspace = useRMStore((s) => s.workspace);
  const indexes = useRMStore((s) => s.indexes);
  const parseError = useRMStore((s) => s.parseError);
  const stage = useRMStore((s) => s.stage);
  const feedbackTarget = useRMStore((s) => s.feedbackTarget);
  const draft = useRMStore((s) => s.draft);
  const storageAvailable = useRMStore((s) => s.storageAvailable);
  const draftDirty = useRMStore((s) => s.draftDirty);
  const submitting = useRMStore((s) => s.submitting);
  const submittedBanner = useRMStore((s) => s.submittedBanner);
  const statusMessage = useRMStore((s) => s.statusMessage);
  const canUndo = useRMStore((s) => s.history.past.length > 0);
  const canRedo = useRMStore((s) => s.history.future.length > 0);

  const initFromEmbedded = useRMStore((s) => s.initFromEmbedded);
  const setStage = useRMStore((s) => s.setStage);
  const setFeedbackTarget = useRMStore((s) => s.setFeedbackTarget);
  const setTier2Tab = useRMStore((s) => s.setTier2Tab);
  const openDocumentAt = useRMStore((s) => s.openDocumentAt);
  const addAnnotation = useRMStore((s) => s.addAnnotation);
  const setStatusMessage = useRMStore((s) => s.setStatusMessage);
  const undo = useRMStore((s) => s.undo);
  const redo = useRMStore((s) => s.redo);
  const dismissSubmittedBanner = useRMStore((s) => s.dismissSubmittedBanner);
  const downloadResult = useRMStore((s) => s.downloadResult);
  const submitResult = useRMStore((s) => s.submitResult);
  const flushDraftNow = useRMStore((s) => s.flushDraftNow);

  const sessionBridge = window.researchspecReviewSession ?? null;

  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia("(max-width:768px)").matches);
  const [leftOpen, setLeftOpen] = useState(() => !window.matchMedia("(max-width:768px)").matches);
  const [rightOpen, setRightOpen] = useState(() => !window.matchMedia("(max-width:768px)").matches);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [pendingSelection, setPendingSelection] = useState<{ anchor: TextAnchor; rect: DOMRect } | null>(null);
  const [composerState, setComposerState] = useState<{ anchor: TextAnchor | WholeAnchor; rect: DOMRect; body: string } | null>(null);

  const centerScrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const readingPanelRef = useRef<HTMLElement>(null);
  const requestNoteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    initFromEmbedded();
  }, [initFromEmbedded]);

  useEffect(() => {
    const onPageHide = () => flushDraftNow();
    const onVis = () => {
      if (document.visibilityState === "hidden") flushDraftNow();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [flushDraftNow]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width:768px)");
    const onChange = () => {
      setIsNarrow(mq.matches);
      setLeftOpen(!mq.matches);
      setRightOpen(!mq.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Capture text selection inside reading panel (supports single-block and same-flow spans across inline math/citations)
  const captureSelection = useCallback(() => {
    const { workspace: w, indexes: idx } = useRMStore.getState();
    if (!w || !idx) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      if (document.activeElement?.id !== "add-selection") setPendingSelection(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const resolveNode = (container: Node, offset: number, isEnd: boolean): HTMLElement | null => {
      const baseEl = container.nodeType === 1 ? (container as Element) : container.parentElement;
      const direct = baseEl?.closest<HTMLElement>("#reading [data-block-id]");
      if (direct) return direct;
      if (container.nodeType === 1) {
        const el = container as Element;
        const childIdx = isEnd ? Math.max(0, offset - 1) : Math.min(el.childNodes.length - 1, offset);
        const child = el.childNodes[childIdx];
        const childEl = child?.nodeType === 1 ? (child as Element) : child?.parentElement;
        return childEl?.closest<HTMLElement>("#reading [data-block-id]") ?? childEl?.querySelector<HTMLElement>("[data-block-id]") ?? null;
      }
      return null;
    };

    const startNode = resolveNode(range.startContainer, range.startOffset, false);
    const endNode = resolveNode(range.endContainer, range.endOffset, true);
    if (!startNode || !endNode) {
      setPendingSelection(null);
      if (startNode || endNode) notifyToast("跨区块选区请分别批注。");
      return;
    }
    const startBlock = idx.blocksMap.get(startNode.dataset.blockId ?? "");
    const endBlock = idx.blocksMap.get(endNode.dataset.blockId ?? "");
    if (!startBlock || !endBlock || startBlock.kind === "image" || endBlock.kind === "image") return;
    const doc = w.documents.find((d) => d.blocks.some((b) => b.id === startBlock.id));
    if (!doc) return;

    const offsetInNode = (el: HTMLElement, block: typeof startBlock, container: Node, offset: number, isEnd: boolean): number => {
      if (isFlowInlineAtomic(block)) return isEnd ? block.text.length : 0;
      if (!el.contains(container)) return isEnd ? block.text.length : 0;
      const preceding = document.createRange();
      preceding.selectNodeContents(el);
      preceding.setEnd(container, offset);
      return preceding.toString().length;
    };

    const startOffset = offsetInNode(startNode, startBlock, range.startContainer, range.startOffset, false);
    const endOffset = offsetInNode(endNode, endBlock, range.endContainer, range.endOffset, true);
    const anchor = makeFlowTextAnchor(doc.blocks, startBlock.id, startOffset, endBlock.id, endOffset, w.snapshot_id);
    if (!anchor) {
      setPendingSelection(null);
      if (startBlock.id !== endBlock.id) notifyToast("跨区块选区请分别批注。");
      return;
    }
    setPendingSelection({ anchor, rect: range.getBoundingClientRect() });
  }, []);

  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        if (document.activeElement?.id !== "add-selection") setPendingSelection(null);
        return;
      }
      captureSelection();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable));

      if (event.key === "Escape") {
        if (composerState) {
          setComposerState(null);
          return;
        }
        if (pendingSelection) {
          setPendingSelection(null);
          window.getSelection()?.removeAllRanges();
        }
        if (isNarrow) {
          setLeftOpen(false);
          setRightOpen(false);
        }
        return;
      }
      if (inInput || composerState) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (!event.ctrlKey && !event.metaKey && event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [captureSelection, composerState, pendingSelection, isNarrow, undo, redo]);

  const getSelectionRect = useCallback(() => pendingSelection?.rect ?? null, [pendingSelection]);
  const getComposerRect = useCallback(() => composerState?.rect ?? null, [composerState]);

  const atoms = workspace?.business.atomic_comments ?? [];
  const blockedCount = workspace ? atoms.filter((c) => isCommentBlocked(workspace, String(c.comment_id))).length : 0;
  const unlocatedCount = workspace ? atoms.filter((c) => isCommentUnlocated(workspace, String(c.comment_id))).length : 0;

  const draftStatusText = !storageAvailable
    ? "仅内存暂存"
    : draftDirty
      ? "正在保存…"
      : draft.export_revision > 0
        ? `已提交 #${draft.export_revision}`
        : "草稿已保存";

  return (
    <Tooltip.Provider>
      <header className="app-header">
        <div className="header-left">
          <div className="brand" id="brandSlot">
            <BrandMark />
            <span className="hide-narrow">修订工作台</span>
          </div>
          <span className="header-divider hide-narrow" aria-hidden="true" />
          <div className="doc-title-group">
            <h1 className="doc-title" id="title" title={workspace?.title ?? "论文修订工作台"}>
              {workspace?.title ?? "论文修订工作台"}
            </h1>
            {workspace && (
              <span className="badge badge-warm hide-narrow" id="identity-pill">
                <Lock size={11} aria-hidden="true" />
                <span>{workspace.context.round_id ? `第 ${workspace.context.round_id} 轮` : "准备阶段"}</span>
              </span>
            )}
          </div>

          {workspace && indexes && (
            <nav className="rm-stage-stepper" id="stages" role="tablist" aria-label="修订工作台四阶段">
              {STAGE_DEFS.map((def) => {
                const isSelected = stage === def.id;
                let dotClass = "rm-stage-dot";
                if (def.id === "round") {
                  dotClass += draft.feedback.seen.some((r) => r.scope_id === "round") ? " is-confirmed" : " is-neutral";
                } else {
                  const sc = resolveScopeForStage(workspace, indexes, def.id);
                  if (sc && draft.feedback.confirmations.some((r) => r.scope_id === sc.scope_id)) dotClass += " is-confirmed";
                }
                return (
                  <button
                    key={def.id}
                    type="button"
                    role="tab"
                    className="rm-stage-tab"
                    aria-selected={isSelected}
                    aria-pressed={isSelected}
                    onClick={() => setStage(def.id)}
                  >
                    <span className="rm-stage-num">{def.num}</span>
                    <span>{def.short}</span>
                    <span className={dotClass} aria-hidden="true" />
                  </button>
                );
              })}
            </nav>
          )}
          <span className="grow rs-grow" />
        </div>

        <div className="header-right">
          <span
            className={`draft-indicator${!storageAvailable ? " is-warn" : draftDirty ? " is-dirty" : ""}`}
            id="draft-indicator"
            role="status"
          >
            <span className="draft-dot" aria-hidden="true" />
            <span id="session-status">{draftStatusText}</span>
          </span>

          <ThemeSwitcher />

          <TooltipButton className="icon-btn hide-narrow" label="快捷键" shortcut="?" onClick={() => setShortcutsOpen(true)}>
            <Keyboard size={15} />
          </TooltipButton>

          <TooltipButton id="undo" className="icon-btn hide-narrow" label="撤销" shortcut="⌘Z" disabled={!canUndo} onClick={undo}>
            <Undo2 size={15} />
          </TooltipButton>
          <TooltipButton id="redo" className="icon-btn hide-narrow" label="重做" shortcut="⇧⌘Z" disabled={!canRedo} onClick={redo}>
            <Redo2 size={15} />
          </TooltipButton>

          <TooltipButton
            className={`icon-btn hide-narrow${leftOpen ? " on" : ""}`}
            label="审稿意见与文档"
            onClick={() => setLeftOpen((v) => !v)}
          >
            <PanelLeft size={15} />
          </TooltipButton>
          <TooltipButton
            className={`icon-btn hide-narrow${rightOpen ? " on" : ""}`}
            label="反馈与确认"
            onClick={() => setRightOpen((v) => !v)}
          >
            <PanelRight size={15} />
          </TooltipButton>

          <button
            type="button"
            className={`btn btn-sm hide-narrow ${sessionBridge ? "btn-secondary" : "btn-primary"}`}
            id="download"
            disabled={!workspace || submitting}
            onClick={downloadResult}
          >
            <Download size={13} aria-hidden="true" />
            <span>备用下载</span>
          </button>

          {sessionBridge && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              id="export"
              disabled={!workspace || submitting}
              onClick={() => void submitResult()}
            >
              <Send size={13} aria-hidden="true" />
              <span>{submitting ? "提交中…" : "提交结果"}</span>
            </button>
          )}
        </div>
      </header>

      <div className="status-banners">
        <div className="status-banner is-warn" id="storage-banner" role="alert" hidden={storageAvailable}>
          <div className="status-banner-main">
            <AlertTriangle size={15} aria-hidden="true" />
            <span id="storage-status">浏览器存储不可用，草稿仅暂存于内存；仍可直接提交或下载备用结果。</span>
          </div>
          <div className="status-banner-actions">
            <button type="button" className="btn btn-surface btn-xs" id="banner-download" onClick={downloadResult}>
              下载备用结果
            </button>
          </div>
        </div>

        <div className="status-banner is-success" id="submit-banner" role="status" hidden={!submittedBanner}>
          <div className="status-banner-main">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span id="submit-banner-title">已提交修订建议 #{submittedBanner?.revision ?? 0}</span>
            <code className="path-code" id="submit-banner-path">
              {submittedBanner?.path ?? ""}
            </code>
          </div>
          <div className="status-banner-actions">
            <button
              type="button"
              className="btn btn-surface btn-xs"
              id="copy-path-btn"
              onClick={() => {
                if (!submittedBanner?.path) return;
                void copyTextToClipboard(submittedBanner.path).then((ok) =>
                  notifyToast(ok ? "已复制结果路径" : "无法访问剪贴板，请直接选中复制"),
                );
              }}
            >
              <Copy size={12} aria-hidden="true" />
              <span>复制路径</span>
            </button>
            <button type="button" className="icon-btn icon-btn-xs" id="close-submit-banner" aria-label="关闭提交提示" onClick={dismissSubmittedBanner}>
              <X size={14} />
            </button>
          </div>
        </div>
      </div>

      {workspace && indexes && (
        <div className="rm-subbar">
          <div className="rm-subbar-pills">
            <span className="badge badge-warm">
              焦点：{workspace.context.active_comment_id ? shortCommentLabel(indexes.commentsMap, workspace.context.active_comment_id) : "无"}
            </span>
            <span className="badge badge-muted">正式状态：{workspace.context.formal_status ?? "未知"}</span>
            {blockedCount > 0 && <span className="badge badge-danger">阻断 {blockedCount}</span>}
            {unlocatedCount > 0 && <span className="badge badge-warn">未定位 {unlocatedCount}</span>}
            {workspace.unresolved.length > 0 && <span className="badge badge-warn">待核对 {workspace.unresolved.length}</span>}
          </div>
          <span id="message" className="rm-subbar-msg" role="status" aria-live="polite">
            {statusMessage}
          </span>
        </div>
      )}

      {parseError || !workspace ? (
        <div className="empty-state" style={{ flex: 1 }}>
          <div className="empty-state-title">{parseError ?? "请打开 Agent 准备的审阅件"}</div>
        </div>
      ) : (
        <ResizableWorkspace
          id="rm-workspace"
          leftId="rm-left"
          rightId="rm-right"
          prefsScope="revision-master"
          defaultLeftWidth={276}
          defaultRightWidth={372}
          leftOpen={leftOpen}
          rightOpen={rightOpen}
          isNarrow={isNarrow}
          onCloseMobileDrawers={() => {
            setLeftOpen(false);
            setRightOpen(false);
          }}
          leftAriaLabel="审稿意见与冻结文档目录"
          centerAriaLabel="当前对象与候选内容"
          rightAriaLabel="审阅反馈与范围确认"
          leftPane={
            <LeftRail
              onSelectObject={() => {
                if (isNarrow) setLeftOpen(false);
                requestAnimationFrame(() => headingRef.current?.focus());
              }}
              onOpenDocument={(docId) => {
                openDocumentAt(docId, 0);
                if (isNarrow) setLeftOpen(false);
                requestAnimationFrame(() =>
                  scrollIntoContainer(centerScrollRef.current, readingPanelRef.current, { block: "start", behavior: "smooth" }),
                );
              }}
            />
          }
          centerPane={
            <div ref={centerScrollRef} className="rm-center-scroll" id="rmCenterScroll">
              <StagesView headingRef={headingRef} />
              <TraceAndReading
                readingPanelRef={readingPanelRef}
                onOpenWholeComposer={(anchor) => {
                  const targetEl = document.querySelector<HTMLElement>(`#reading [data-block-id="${CSS.escape(anchor.block_id)}"]`);
                  setComposerState({
                    anchor,
                    rect: targetEl?.getBoundingClientRect() ?? new DOMRect(160, 160, 20, 20),
                    body: "",
                  });
                }}
                onCaptureSelection={captureSelection}
                onHighlightClick={(note) => {
                  setStatusMessage(note);
                  setTier2Tab("recorded");
                  setRightOpen(true);
                }}
                onFocusRelationFeedback={(relTarget) => {
                  setFeedbackTarget(relTarget);
                  setRightOpen(true);
                  requestAnimationFrame(() => requestNoteRef.current?.focus());
                }}
              />
            </div>
          }
          rightPane={
            <FeedbackRail
              requestNoteRef={requestNoteRef}
              onJumpToAnchorBlock={(blockId) => {
                const targetEl = document.querySelector<HTMLElement>(`#reading [data-block-id="${CSS.escape(blockId)}"]`);
                scrollIntoContainer(centerScrollRef.current, targetEl, { block: "center", behavior: "smooth" });
              }}
            />
          }
          mobileNav={[
            {
              id: "rm-mnav-list",
              label: "审稿意见",
              icon: <ListTree size={17} />,
              active: leftOpen,
              onClick: () => {
                setLeftOpen((v) => !v);
                setRightOpen(false);
              },
            },
            {
              id: "rm-mnav-main",
              label: "当前对象",
              icon: <BookOpen size={17} />,
              active: !leftOpen && !rightOpen,
              onClick: () => {
                setLeftOpen(false);
                setRightOpen(false);
              },
            },
            {
              id: "rm-mnav-right",
              label: "反馈确认",
              icon: <CheckCircle2 size={17} />,
              active: rightOpen,
              onClick: () => {
                setRightOpen((v) => !v);
                setLeftOpen(false);
              },
            },
          ]}
        />
      )}

      <FloatingSelectionBar
        id="add-selection"
        open={Boolean(pendingSelection && !composerState)}
        label="批注所选文字"
        getReferenceRect={getSelectionRect}
        onActivate={() => {
          if (!pendingSelection) return;
          setComposerState({ anchor: pendingSelection.anchor, rect: pendingSelection.rect, body: "" });
          setPendingSelection(null);
        }}
        onBlurEmpty={() => {
          const sel = window.getSelection();
          if (!sel || sel.isCollapsed || sel.rangeCount === 0) setPendingSelection(null);
        }}
      />

      <FloatingComposer
        open={Boolean(composerState)}
        locationLabel="冻结稿件批注"
        quote={composerState?.anchor.exact_quote ?? ""}
        body={composerState?.body ?? ""}
        canSubmit={Boolean(composerState?.body.trim())}
        getReferenceRect={getComposerRect}
        onBodyChange={(body) => setComposerState((prev) => (prev ? { ...prev, body } : null))}
        onSubmit={() => {
          if (!composerState || !composerState.body.trim()) return;
          addAnnotation(feedbackTarget, composerState.body, composerState.anchor);
          setComposerState(null);
          window.getSelection()?.removeAllRanges();
        }}
        onCancel={() => {
          setComposerState(null);
          window.getSelection()?.removeAllRanges();
        }}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} shortcuts={RM_SHORTCUTS} />
      <ToastViewport />
    </Tooltip.Provider>
  );
}
