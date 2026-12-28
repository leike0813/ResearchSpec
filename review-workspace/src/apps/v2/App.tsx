import { offlineWorkspace } from "./store";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  Info,
  Keyboard,
  Layers,
  ListTree,
  Lock,
  MessageCircle,
  MessageSquare,
  PanelLeft,
  PanelRight,
  Redo2,
  Send,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  expandAnchorToBlockSlices,
  getFlowGroup,
  isFlowInlineAtomic,
  makeFlowTextAnchor,
  makeWholeFlowTextAnchor,
} from "../../core/flow-anchor";
import { copyTextToClipboard, scrollIntoContainer } from "../../core/storage";
import type { CommentAnchor, ReviewBlock } from "../../core/types";
import { isDraftAnchorUsable, makeWholeAnchor, WHOLE_KINDS } from "../../core/v2-contract";
import { BrandMark } from "../../kit/BrandMark";
import { ConfirmDialog } from "../../kit/ConfirmDialog";
import { FloatingComposer } from "../../kit/FloatingComposer";
import { FloatingOverlapMenu, type FloatingMenuAction } from "../../kit/FloatingOverlapMenu";
import { FloatingSelectionBar } from "../../kit/FloatingSelectionBar";
import { ImageAnnotatorModal } from "../../kit/ImageAnnotatorModal";
import { ResizableWorkspace } from "../../kit/ResizableWorkspace";
import { ShortcutsDialog, type ShortcutEntry } from "../../kit/ShortcutsDialog";
import { ThemeSwitcher } from "../../kit/ThemeSwitcher";
import { notifyToast } from "../../kit/toast";
import { ToastViewport } from "../../kit/ToastViewport";
import { TooltipButton } from "../../kit/TooltipButton";
import { AnnotationRail } from "./AnnotationRail";
import { DiscussionPanel } from "./DiscussionPanel";
import { MAX_DISCUSSION_NOTES, MAX_DISCUSSION_TARGETS, makeTarget, useDiscussion, type DiscussionTarget } from "./discussion";
import type { RenderedMark } from "./BlockView";
import { rangeForTextAnchor, rangeOffset, selectionRect } from "./dom-range";
import { InfoDialog } from "./InfoDialog";
import { PaperReader } from "./PaperReader";
import { RangeHandles } from "./RangeHandles";
import { DraftTransfer } from "./DraftTransfer";
import { RevisionComparison } from "./RevisionComparison";
import { ROUND_STATE_LABEL } from "./round";
import { RoundSubmissionPreview } from "./RoundPreview";
import { computeUnifiedEntries, type ReadingPoint, useV2Store } from "./store";
import { useReading } from "./reading";
import { TocRail } from "./TocRail";

const V2_SHORTCUTS: readonly ShortcutEntry[] = [
  { action: "下一条 / 上一条批注", keys: "j / k" },
  { action: "快速处置 Agent 项（采用 / 不采用 / 需调整 / 暂缓）", keys: "1 / 2 / 3 / 4" },
  { action: "整块批注当前聚焦段落", keys: "c" },
  { action: "聚焦批注搜索", keys: "/" },
  { action: "撤销 / 重做", keys: "⌘Z / ⇧⌘Z" },
  { action: "在编辑器中保存批注", keys: "⌘Enter" },
  { action: "关闭浮层或取消选区", keys: "Esc" },
  { action: "显示快捷键说明", keys: "?" },
  { action: "图片画布：选择 / 平移 / 适应窗口 / 1:1 缩放", keys: "V / H / 0 / 1" },
  { action: "图片画布：点 / 矩形 / 椭圆 / 多边形 / 箭头 / 直线 / 画笔 / 荧光笔 / 引出标签", keys: "P / R / O / G / A / L / B / M / T" },
  { action: "图片画布：按住临时平移 / 按住预览原图 / 聚焦选中标注", keys: "Space / \\ / F" },
];

export function App() {
  const workspace = useV2Store((s) => s.workspace);
  const indexes = useV2Store((s) => s.indexes);
  const comments = useV2Store((s) => s.comments);
  const decisions = useV2Store((s) => s.decisions);
  const assessments = useV2Store((s) => s.assessments);
  const lastSubmittedAssessments = useV2Store((s) => s.lastSubmittedAssessments);
  const activeId = useV2Store((s) => s.activeId);
  const forcedId = useV2Store((s) => s.forcedId);
  const originFilter = useV2Store((s) => s.originFilter);
  const dispositionFilter = useV2Store((s) => s.dispositionFilter);
  const roundStateFilter = useV2Store((s) => s.roundStateFilter);
  const cardSearch = useV2Store((s) => s.cardSearch);
  const docSearch = useV2Store((s) => s.docSearch);
  const docHitIndex = useV2Store((s) => s.docHitIndex);
  const paperZoom = useV2Store((s) => s.paperZoom);
  const pendingSelection = useV2Store((s) => s.pendingSelection);
  const composer = useV2Store((s) => s.composer);
  const imageModal = useV2Store((s) => s.imageModal);
  const formulaSourceBlockId = useV2Store((s) => s.formulaSourceBlockId);
  const storageAvailable = useV2Store((s) => s.storageAvailable);
  const draftDirty = useV2Store((s) => s.draftDirty);
  const connectedDraft = useV2Store(s => !!s.syncStatus);
  const exportRevision = useV2Store((s) => s.exportRevision);
  const submitting = useV2Store((s) => s.submitting);
  const submittedBanner = useV2Store((s) => s.submittedBanner);
  const canUndo = useV2Store((s) => s.history.past.length > 0);
  const canRedo = useV2Store((s) => s.history.future.length > 0);

  const importRawWorkspace = useV2Store((s) => s.importRawWorkspace);
  const setActiveId = useV2Store((s) => s.setActiveId);
  const setShowComparison = useV2Store((s) => s.setShowComparison);
  const popScrollStop = useV2Store((s) => s.popScrollStop);
  const setPendingSelection = useV2Store((s) => s.setPendingSelection);
  const openComposerForText = useV2Store((s) => s.openComposerForText);
  const openComposerForWhole = useV2Store((s) => s.openComposerForWhole);
  const setComposerBody = useV2Store((s) => s.setComposerBody);
  const setComposerAnchor = useV2Store((s) => s.setComposerAnchor);
  const setComposerReselecting = useV2Store((s) => s.setComposerReselecting);
  const closeComposer = useV2Store((s) => s.closeComposer);
  const saveComposer = useV2Store((s) => s.saveComposer);
  const openImageModal = useV2Store((s) => s.openImageModal);
  const closeImageModal = useV2Store((s) => s.closeImageModal);
  const createImageMarkComment = useV2Store((s) => s.createImageMarkComment);
  const updateImageMarkComment = useV2Store((s) => s.updateImageMarkComment);
  const removeComment = useV2Store((s) => s.removeComment);
  const setFormulaSourceBlockId = useV2Store((s) => s.setFormulaSourceBlockId);
  const setItemDisposition = useV2Store((s) => s.setItemDisposition);
  const undo = useV2Store((s) => s.undo);
  const redo = useV2Store((s) => s.redo);
  const dismissSubmittedBanner = useV2Store((s) => s.dismissSubmittedBanner);
  const downloadResult = useV2Store((s) => s.downloadResult);
  const submitResult = useV2Store((s) => s.submitResult);
  const prepareValidatedResult = useV2Store((s) => s.prepareValidatedResult);
  const flushDraftNow = useV2Store((s) => s.flushDraftNow);

  const sessionBridge = window.researchspecReviewSession ?? null;

  const [reading, setReading] = useState(false);
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia("(max-width:768px)").matches);
  const [leftOpen, setLeftOpen] = useState(() => !window.matchMedia("(max-width:768px)").matches);
  const [rightOpen, setRightOpen] = useState(() => !window.matchMedia("(max-width:768px)").matches);
  const [discussing, setDiscussing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const chat = useDiscussion(workspace);
  const { targets: discussionTargets, target: discussionTarget, setUnread } = chat;
  const canDiscuss = chat.available && (chat.status === "online" || chat.status === "reconnecting");
  const [infoOpen, setInfoOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"submit" | "download" | null>(null);
  const [flashingBlockId, setFlashingBlockId] = useState<string | null>(null);
  const [menuState, setMenuState] = useState<{ open: boolean; title: string; actions: FloatingMenuAction[]; rect: DOMRect | null }>({
    open: false,
    title: "",
    actions: [],
    rect: null,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const cardsContainerRef = useRef<HTMLDivElement>(null);
  const cardSearchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blockElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const registerBlockEl = useCallback((blockId: string, el: HTMLElement | null) => {
    if (el) blockElsRef.current.set(blockId, el);
    else blockElsRef.current.delete(blockId);
  }, []);

  const getBlockWrap = useCallback((blockId: string) => blockElsRef.current.get(blockId) ?? null, []);

  // Auto-load session workspace once on mount
  useEffect(() => {
    const initial = sessionBridge?.workspace ?? offlineWorkspace;
    if (initial) importRawWorkspace(initial);
  }, [sessionBridge, importRawWorkspace]);

  // Apply zoom CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty("--paper-zoom", String(paperZoom / 100));
  }, [paperZoom]);

  // Flush draft on pagehide / hidden
  useEffect(() => {
    const onPageHide = () => flushDraftNow();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushDraftNow();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [flushDraftNow]);

  // Responsive breakpoint sync
  useEffect(() => {
    const mq = window.matchMedia("(max-width:768px)");
    const onChange = () => {
      setIsNarrow(mq.matches);
      setLeftOpen(!mq.matches && !reading);
      setRightOpen(!mq.matches && !reading);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [reading]);

  // Derived entries, filters, marks, search hits
  const allEntries = useMemo(
    () => computeUnifiedEntries(workspace, indexes, comments, assessments, lastSubmittedAssessments),
    [workspace, indexes, comments, assessments, lastSubmittedAssessments],
  );

  useEffect(() => {
    if (chat.unread && rightOpen && discussing) setUnread(false);
  }, [chat.unread, rightOpen, discussing, setUnread]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !isNarrow || !discussing || !rightOpen) return;
    const style = document.documentElement.style;
    const adjust = () => {
      style.setProperty("--discussion-height", viewport.height + "px");
      style.setProperty("--discussion-top", viewport.offsetTop + "px");
    };
    adjust();
    viewport.addEventListener("resize", adjust);
    viewport.addEventListener("scroll", adjust);
    return () => {
      viewport.removeEventListener("resize", adjust);
      viewport.removeEventListener("scroll", adjust);
      style.removeProperty("--discussion-height");
      style.removeProperty("--discussion-top");
    };
  }, [isNarrow, discussing, rightOpen]);

  const startDiscussion = useCallback((anchor: CommentAnchor, meta?: Pick<DiscussionTarget, "item_id" | "user_note" | "annotation">) => {
    if (!workspace) return;
    const target = makeTarget(workspace, { anchor, ...meta });
    const result = chat.addReference(target);
    if (result === "duplicate") {
      notifyToast("该位置已在当前引用中。");
      return;
    }
    if (result === "full") notifyToast(`一次最多引用 ${MAX_DISCUSSION_TARGETS} 处，请先移除一处。`);
    if (result === "too_large") notifyToast(`所选批注合计超过 ${MAX_DISCUSSION_NOTES} 字，请移除部分引用。`);
    setPendingSelection(null);
    window.getSelection()?.removeAllRanges();
    setDiscussing(true);
    setRightOpen(true);
    if (isNarrow) setLeftOpen(false);
    requestAnimationFrame(() => document.getElementById("discussion-question")?.focus({ preventScroll: true }));
  }, [workspace, isNarrow, setPendingSelection, chat.addReference]);

  const discussBlock = useCallback((id: string) => {
    const block = indexes?.blockMap.get(id);
    if (block && workspace) startDiscussion(makeWholeFlowTextAnchor(workspace.document.blocks, id, workspace.snapshot_id)
      ?? makeWholeAnchor(block, workspace.snapshot_id));
  }, [indexes, workspace, startDiscussion]);

  const activateSelection = useCallback((discuss = false) => {
    const state = useV2Store.getState();
    if (!pendingSelection || pendingSelection !== state.pendingSelection || !state.workspace) return;
    const { anchor, workspaceId } = pendingSelection;
    setPendingSelection(null);
    window.getSelection()?.removeAllRanges();
    if (state.workspace.workspace_id !== workspaceId ||
        !isDraftAnchorUsable(anchor, state.workspace)) return;
    if (state.composer?.reselecting) setComposerAnchor(anchor);
    else if (discuss) startDiscussion(anchor);
    else openComposerForText(anchor);
  }, [pendingSelection, setPendingSelection, setComposerAnchor, startDiscussion, openComposerForText]);

  const discussEntry = useCallback((entry: (typeof allEntries)[number]) => {
    if (!entry.location || !workspace) return;
    const { blockId, start, end } = entry.location;
    const block = indexes?.blockMap.get(blockId);
    if (!block) return;
    const anchor = entry.comment?.anchor ?? makeFlowTextAnchor(workspace.document.blocks, blockId, start, blockId, end, workspace.snapshot_id)
      ?? makeWholeAnchor(block, workspace.snapshot_id);
    const meta = entry.origin === "agent" && entry.item
      ? { item_id: entry.item.item_id, annotation: entry.item.recommendation.action }
      : entry.comment ? { user_note: entry.comment.body } : undefined;
    startDiscussion(anchor, meta);
  }, [workspace, indexes, startDiscussion]);

  const isVisibleEntry = useCallback(
    (entry: (typeof allEntries)[number]) => {
      if (originFilter !== "all" && entry.origin !== originFilter) return false;
      if (roundStateFilter !== "all") {
        if (entry.origin !== "round" || entry.round?.state !== roundStateFilter) return false;
      }
      if (dispositionFilter !== "all") {
        if (entry.origin !== "agent" || (decisions[entry.id]?.disposition ?? "pending") !== dispositionFilter) return false;
      }
      const q = cardSearch.trim().toLowerCase();
      if (!q) return true;
      const sectionText = entry.section ? (indexes?.blockMap.get(entry.section)?.text ?? "") : (entry.sectionLabel ?? "");
      const roundText = entry.round
        ? [
            entry.round.issue.origin.comment_id,
            entry.round.issue.origin.side,
            entry.round.issue.origin.quote,
            entry.round.issue.body,
            entry.round.issue.section,
            entry.round.issue.reason ?? "",
            entry.round.response?.explanation ?? "",
            entry.round.response?.before?.quote ?? "",
            entry.round.response?.after?.quote ?? "",
            entry.round.response?.missing ?? "",
            entry.round.assessment?.reason ?? "",
            entry.round.lastSubmitted?.reason ?? "",
            ROUND_STATE_LABEL[entry.round.state],
            String(entry.round.ordinal),
          ].join(" ")
        : "";
      const haystack = [
        entry.id,
        entry.title,
        entry.body,
        entry.quote,
        sectionText,
        entry.item?.recommendation.rationale ?? "",
        roundText,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    },
    [originFilter, roundStateFilter, dispositionFilter, cardSearch, decisions, indexes],
  );

  const { shownEntries, isForcedShown } = useMemo(() => {
    const filtered = allEntries.filter(isVisibleEntry);
    const forcedMissing = Boolean(forcedId && allEntries.some((e) => e.id === forcedId && !isVisibleEntry(e)));
    if (!forcedMissing) return { shownEntries: filtered, isForcedShown: false };
    return {
      shownEntries: allEntries.filter((e) => e.id === forcedId || isVisibleEntry(e)),
      isForcedShown: true,
    };
  }, [allEntries, isVisibleEntry, forcedId]);

  const marksByBlock = useMemo(() => {
    const map = new Map<string, RenderedMark[]>();
    if (!workspace) return map;
    for (const entry of allEntries) {
      if (entry.origin === "user" && entry.comment) {
        const slices = expandAnchorToBlockSlices(workspace.document.blocks, entry.comment.anchor);
        for (const slice of slices) {
          const list = map.get(slice.blockId) ?? [];
          list.push({
            id: entry.id,
            start: slice.start,
            end: slice.end,
            mine: true,
            active: entry.id === activeId,
          });
          map.set(slice.blockId, list);
        }
        continue;
      }
      if (!entry.location) continue;
      const list = map.get(entry.location.blockId) ?? [];
      list.push({
        id: entry.id,
        start: entry.location.start,
        end: entry.location.end,
        mine: false,
        active: entry.id === activeId,
      });
      map.set(entry.location.blockId, list);
    }
    if (discussionTargets.length && canDiscuss) {
      for (const item of discussionTargets) {
        for (const slice of expandAnchorToBlockSlices(workspace.document.blocks, item.anchor)) {
          const list = map.get(slice.blockId) ?? [];
          list.push({ ...slice, id: "", discussion: true, active: false, mine: false });
          map.set(slice.blockId, list);
        }
      }
    }
    return map;
  }, [allEntries, activeId, workspace, discussionTargets, canDiscuss]);

  const pdfVisible = useV2Store(s => s.pdfVisible);
  const searchHitBlocks = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q || !workspace) return [];
    return workspace.document.blocks.filter((b) => (!workspace.document.pdf ||
      (indexes?.pdfPages.has(b.id) === pdfVisible && (!pdfVisible || b.kind !== "image"))) &&
      b.text.toLowerCase().includes(q)).map((b) => b.id);
  }, [docSearch, workspace, indexes, pdfVisible]);

  const currentHitBlockId = searchHitBlocks[docHitIndex] ?? null;

  const { key: readingKey, current, go } = useReading(scrollRef, paperRef, getBlockWrap);
  const jumpToBlock = useCallback(
    (blockId: string, focus = false, point?: ReadingPoint) => {
      if (isNarrow) {
        setLeftOpen(false);
        setRightOpen(false);
      }
      go(blockId, focus, point);
      setFlashingBlockId(blockId);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlashingBlockId(null), 1100);
    },
    [isNarrow, go],
  );

  const locateDiscussion = (where: DiscussionTarget) => {
    const id = where.anchor.block_id;
    if (workspace?.document.comparison) {
      if (where.side === "左稿") setShowComparison(true);
      if (!blockElsRef.current.has(id)) useV2Store.getState().setOnlyChangedDiffs(false);
    }
    requestAnimationFrame(() => jumpToBlock(id, true));
  };

  const activateAnnotation = useCallback(
    (id: string, fromDocument: boolean) => {
      const entry = allEntries.find((e) => e.id === id);
      if (!entry) return;
      setActiveId(id, { forceVisible: fromDocument });
      if (fromDocument) {
        setDiscussing(false);
        setRightOpen(true);
        if (isNarrow) setLeftOpen(false);
        requestAnimationFrame(() => {
          const card = cardsContainerRef.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`);
          if (card) {
            scrollIntoContainer(cardsContainerRef.current, card, { block: "nearest" });
            card.querySelector<HTMLElement>("textarea, .disp-btn, .expand")?.focus({ preventScroll: true });
          }
        });
      } else if (entry.location) {
        jumpToBlock(entry.location.blockId, false);
        if (entry.comment?.anchor.kind === "image") {
          openImageModal(entry.location.blockId, id);
        }
      }
    },
    [allEntries, isNarrow, jumpToBlock, openImageModal, setActiveId],
  );

  const requestExport = useCallback(
    (mode: "submit" | "download") => {
      const state = useV2Store.getState();
      if (!state.workspace) return;
      if (state.workspace.round) {
        if (!prepareValidatedResult()) return;
        setPreviewMode(mode);
      } else if (mode === "submit") {
        void submitResult();
      } else {
        downloadResult();
      }
    },
    [prepareValidatedResult, submitResult, downloadResult],
  );

  const handlePreviewCorrect = useCallback(
    (id: string | null) => {
      setPreviewMode(null);
      if (id) activateAnnotation(id, true);
    },
    [activateAnnotation],
  );

  const stepAnnotation = useCallback(
    (delta: number) => {
      if (shownEntries.length === 0) return;
      const idx = shownEntries.findIndex((e) => e.id === activeId);
      const next = idx < 0 ? (delta > 0 ? 0 : shownEntries.length - 1) : (idx + delta + shownEntries.length) % shownEntries.length;
      activateAnnotation(shownEntries[next]!.id, false);
    },
    [shownEntries, activeId, activateAnnotation],
  );

  const captureSelection = useCallback((touch: boolean, reportInvalid: boolean) => {
    const state = useV2Store.getState();
    if (!state.workspace || !state.indexes || (state.composer && !state.composer.reselecting)) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount !== 1) {
      if (!document.activeElement?.closest("#selection-action, .selection-toolbar")) setPendingSelection(null);
      return;
    }
    if (!paperRef.current?.contains(selection.anchorNode) || !paperRef.current.contains(selection.focusNode)) {
      setPendingSelection(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const resolveWrap = (container: Node, offset: number, isEnd: boolean): HTMLElement | null => {
      const baseEl = container.nodeType === 1 ? (container as Element) : container.parentElement;
      const direct = baseEl?.closest<HTMLElement>("[data-block-wrap]");
      if (direct) return direct;
      if (container.nodeType === 1) {
        const el = container as Element;
        const idx = isEnd ? Math.max(0, offset - 1) : Math.min(el.childNodes.length - 1, offset);
        const child = el.childNodes[idx];
        const childEl = child?.nodeType === 1 ? (child as Element) : child?.parentElement;
        return childEl?.closest<HTMLElement>("[data-block-wrap]") ?? childEl?.querySelector<HTMLElement>("[data-block-wrap]") ?? null;
      }
      return null;
    };

    const startWrap = resolveWrap(range.startContainer, range.startOffset, false);
    const endWrap = resolveWrap(range.endContainer, range.endOffset, true);
    if (!startWrap || !endWrap) {
      setPendingSelection(null);
      if (reportInvalid) notifyToast("选区跨越了不相邻的正文或不同对象，请分别批注。");
      return;
    }

    const startBlock = state.indexes.blockMap.get(startWrap.dataset.blockId ?? "");
    const endBlock = state.indexes.blockMap.get(endWrap.dataset.blockId ?? "");
    if (!startBlock || !endBlock) return setPendingSelection(null);

    const computeOffsetInWrap = (wrap: HTMLElement, block: ReviewBlock, container: Node, offset: number, isEnd: boolean): number => {
      if (isFlowInlineAtomic(block)) return isEnd ? block.text.length : 0;
      const target = wrap.querySelector<HTMLElement>("[data-text-target]");
      if (!target) return isEnd ? block.text.length : 0;
      if (target.contains(container)) return rangeOffset(target, container, offset);
      return isEnd ? block.text.length : 0;
    };

    if (startBlock.id === endBlock.id && WHOLE_KINDS.has(startBlock.kind) && !isFlowInlineAtomic(startBlock)) {
      setPendingSelection(null);
      if (reportInvalid) notifyToast("公式、图片和引用请点击对象进行整体批注。");
      return;
    }

    const first = computeOffsetInWrap(startWrap, startBlock, range.startContainer, range.startOffset, false);
    const last = computeOffsetInWrap(endWrap, endBlock, range.endContainer, range.endOffset, true);
    const anchor = makeFlowTextAnchor(
      state.workspace.document.blocks,
      startBlock.id,
      first,
      endBlock.id,
      last,
      state.workspace.snapshot_id,
      { allowAdjacentParagraphs: true, document: state.workspace.document },
    );

    // Paired rows can interleave another side or omit unchanged paragraphs.
    const crossesSides = state.showComparison && startWrap.closest(".compare-side") !== endWrap.closest(".compare-side");
    if (!anchor || crossesSides) {
      setPendingSelection(null);
      if (reportInvalid && startBlock.id !== endBlock.id) {
        notifyToast(state.workspace.document.pdf ? "无法确定跨栏或跨页顺序，请分区选择或标注区域。" : "选区跨越了不相邻的正文或不同对象，请分别批注。");
      }
      return;
    }
    const backwards = selection.focusNode === range.startContainer && selection.focusOffset === range.startOffset;
    const previous = state.pendingSelection;
    if (previous && previous.backwards === backwards && previous.touch === touch &&
        previous.anchor.block_id === anchor.block_id && previous.anchor.end_block_id === anchor.end_block_id &&
        previous.anchor.start === anchor.start && previous.anchor.end === anchor.end) return;
    setPendingSelection({ workspaceId: state.workspace.workspace_id, anchor, backwards, touch });
  }, [setPendingSelection]);

  useEffect(() => {
    let pointer: number | null = null;
    let touch = false;
    const controls = "#selection-action, .selection-toolbar";
    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      const target = event.target as Element;
      if (target.closest(controls + ", .rs-grip, #plus, #minus, #zoom")) return;
      setPendingSelection(null);
      if (paperRef.current?.contains(target) && !target.closest("button")) {
        pointer = event.pointerId;
        touch = event.pointerType === "touch" || event.pointerType === "pen";
      }
    };
    const onUp = (event: PointerEvent) => {
      if (pointer !== event.pointerId) return;
      pointer = null;
      if (event.type === "pointercancel") {
        window.getSelection()?.removeAllRanges();
        setPendingSelection(null);
      } else if (touch || !paperRef.current?.contains(event.target as Node)) captureSelection(touch, true);
    };
    const onChange = () => {
      if (pointer === null) captureSelection(touch, false);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.shiftKey && /^(Arrow|Home|End|Page)/.test(event.key)) {
        touch = false;
        captureSelection(false, true);
      }
    };
    const onMouseUp = (event: MouseEvent) => {
      if (!touch && paperRef.current?.contains(event.target as Node) && !(event.target as Element).closest("button")) {
        captureSelection(false, true);
      }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keyup", onKeyUp);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("keyup", onKeyUp);
    };
  }, [workspace, captureSelection, setPendingSelection]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.target as Element | null)?.closest?.("#revision-comparison, #draft-transfer")) return;
      if (infoOpen || shortcutsOpen || previewMode || imageModal || formulaSourceBlockId || confirmEnd || event.isComposing) return;
      const target = event.target as HTMLElement | null;
      const inInput = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable));

      if (event.key === "Tab" && !event.shiftKey && pendingSelection && !inInput &&
          (target === document.body || paperRef.current?.contains(target))) {
        const action = document.getElementById("selection-action");
        if (action?.getClientRects().length && getComputedStyle(action).visibility !== "hidden") {
          event.preventDefault();
          action.focus({ preventScroll: true });
        }
        return;
      }

      if (event.key === "Escape") {
        if (discussing && target?.closest(".rs-right-pane")) {
          event.preventDefault();
          setDiscussing(false);
          if (isNarrow) setRightOpen(false);
          const anchor = discussionTarget?.anchor;
          if (anchor) blockElsRef.current.get(anchor.block_id)?.querySelector<HTMLElement>("[data-text-target]")?.focus({ preventScroll: true });
          return;
        }
        if (composer) {
          event.preventDefault();
          window.getSelection()?.removeAllRanges();
          setPendingSelection(null);
          if (composer.reselecting) setComposerReselecting(false);
          else closeComposer(true);
          return;
        }
        if (menuState.open) {
          setMenuState((m) => ({ ...m, open: false }));
          return;
        }
        if (isNarrow) {
          setLeftOpen(false);
          setRightOpen(false);
        }
        if (pendingSelection) {
          window.getSelection()?.removeAllRanges();
          setPendingSelection(null);
        }
        return;
      }
      if (composer || inInput || !workspace) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === "j") {
        event.preventDefault();
        stepAnnotation(1);
      } else if (event.key === "k") {
        event.preventDefault();
        stepAnnotation(-1);
      } else if (event.key === "/") {
        event.preventDefault();
        setDiscussing(false);
        setRightOpen(true);
        requestAnimationFrame(() => cardSearchInputRef.current?.focus());
      } else if (canDiscuss && event.key.toLowerCase() === "d") {
        const id = target?.closest<HTMLElement>("[data-block-wrap]")?.dataset.blockId;
        if (pendingSelection) activateSelection(true);
        else if (id) discussBlock(id);
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      } else if (event.key === "c" || event.key === "C") {
        const wrap = target?.closest<HTMLElement>("[data-block-wrap]");
        if (wrap?.dataset.blockId) {
          event.preventDefault();
          openComposerForWhole(wrap.dataset.blockId);
        }
      } else if (activeId && ["1", "2", "3", "4"].includes(event.key)) {
        const entry = allEntries.find((e) => e.id === activeId);
        if (entry?.origin === "agent") {
          event.preventDefault();
          const map = { "1": "include", "2": "exclude", "3": "revise", "4": "defer" } as const;
          setItemDisposition(entry.id, map[event.key as "1" | "2" | "3" | "4"]);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [
    confirmEnd, discussing, discussionTarget, canDiscuss, discussBlock, activateSelection, setComposerReselecting,
    infoOpen,
    shortcutsOpen,
    previewMode,
    imageModal,
    formulaSourceBlockId,
    composer,
    menuState.open,
    isNarrow,
    pendingSelection,
    workspace,
    activeId,
    allEntries,
    closeComposer,
    setPendingSelection,
    redo,
    undo,
    stepAnnotation,
    openComposerForWhole,
    setItemDisposition,
  ]);

  // Open marks or overlap menu
  const handleOpenMarks = useCallback(
    (entries: RenderedMark[], event: React.MouseEvent | React.KeyboardEvent) => {
      if (entries.length === 1) {
        activateAnnotation(entries[0]!.id, true);
        return;
      }
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const actions: FloatingMenuAction[] = entries.map((entry) => {
        const item = allEntries.find((e) => e.id === entry.id);
        return {
          id: entry.id,
          badge: item?.origin === "agent"
            ? { text: "Agent", tone: "agent" as const }
            : item?.origin === "round"
              ? { text: "跨轮意见", tone: "warm" as const }
              : { text: "我的批注", tone: "user" as const },
          meta: entry.id,
          label: item?.body ?? entry.id,
          onSelect: () => activateAnnotation(entry.id, true),
        };
      });
      setMenuState({ open: true, title: `${entries.length} 条重叠批注`, actions, rect });
    },
    [allEntries, activateAnnotation],
  );

  // Open object menu for image / formula / citation
  const handleOpenObjectMenu = useCallback(
    (block: ReviewBlock, rect: DOMRect) => {
      const actions: FloatingMenuAction[] = [
        {
          id: "whole",
          label: "添加整块批注",
          primary: true,
          onSelect: () => openComposerForWhole(block.id),
        },
      ];
      if (block.kind === "image") {
        actions.push({
          id: "inspect-img",
          label: "打开图片标注画布",
          onSelect: () => openImageModal(block.id, null),
        });
      } else if (block.kind === "formula") {
        actions.push({
          id: "inspect-tex",
          label: "查看公式源码",
          onSelect: () => setFormulaSourceBlockId(block.id),
        });
      }
      const existing = marksByBlock.get(block.id) ?? [];
      for (const m of existing) {
        const item = allEntries.find((e) => e.id === m.id);
        if (item) {
          actions.push({
            id: `jump-${m.id}`,
            badge: item.origin === "agent"
              ? { text: "Agent", tone: "agent" as const }
              : item.origin === "round"
                ? { text: "跨轮意见", tone: "warm" as const }
                : { text: "我的批注", tone: "user" as const },
            meta: m.id,
            label: item.body.slice(0, 32),
            onSelect: () => activateAnnotation(m.id, true),
          });
        }
      }
      setMenuState({ open: true, title: block.kind === "image" ? "图片操作" : block.kind === "formula" ? "公式操作" : "引用操作", actions, rect });
    },
    [openComposerForWhole, openImageModal, setFormulaSourceBlockId, marksByBlock, allEntries, activateAnnotation],
  );

  // Virtual reference rects for Floating UI
  const getSelectionRect = useCallback((): DOMRect | null => {
    const reader = scrollRef.current;
    if (!pendingSelection || !indexes || !reader) return null;
    const { anchor, backwards, touch } = pendingSelection;
    const range = rangeForTextAnchor(getBlockWrap, indexes.blockMap, anchor);
    return range && selectionRect(range, reader, backwards, touch);
  }, [pendingSelection, indexes, getBlockWrap]);

  const getComposerRect = useCallback((): DOMRect | null => {
    if (!composer || !indexes) return null;
    if (composer.anchor.kind === "text") {
      try {
        const r = rangeForTextAnchor(getBlockWrap, indexes.blockMap, composer.anchor);
        if (r) return r.getBoundingClientRect();
      } catch {
        /* fallback */
      }
    }
    return getBlockWrap(composer.anchor.block_id)?.getBoundingClientRect() ?? null;
  }, [composer, indexes, getBlockWrap]);

  // Bind a direct native 'change' listener on #file so non-bubbling Event('change')
  // dispatched by offline preview harnesses works seamlessly alongside interactive picks.
  useLayoutEffect(() => {
    const input = fileInputRef.current;
    if (!input) return;
    const onNativeChange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const raw = JSON.parse(await file.text()) as unknown;
        importRawWorkspace(raw);
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      } catch {
        notifyToast("无法读取该文件：不是有效的 JSON。");
      } finally {
        input.value = "";
        // Let offline harnesses wait for the async import without polling virtual timers.
        input.dispatchEvent(new Event("researchspec:review-import-complete"));
      }
    };
    const handler = () => {
      void onNativeChange();
    };
    input.addEventListener("change", handler);
    return () => input.removeEventListener("change", handler);
  }, [importRawWorkspace, workspace]);

  const activeListIndex = shownEntries.findIndex((e) => e.id === activeId);
  const previousRails = useRef([true, true]);
  const toggleReading = () => {
    if (!reading) previousRails.current = [leftOpen, rightOpen];
    setLeftOpen(reading && !isNarrow && !!previousRails.current[0]);
    setRightOpen(reading && !isNarrow && !!previousRails.current[1]);
    setReading(!reading);
  };

  const composerBlock = composer && indexes ? indexes.blockMap.get(composer.anchor.block_id) : null;
  const endBlockId = composer?.anchor.kind === "text" && composer.anchor.end_block_id;
  const multiParagraph = Boolean(workspace && composerBlock && endBlockId &&
    !getFlowGroup(workspace.document.blocks, composerBlock.id).some(block => block.id === endBlockId));
  const composerValid = Boolean(composer && workspace && isDraftAnchorUsable(composer.anchor, workspace));
  const composerSectionLabel =
    composerBlock && indexes
      ? (indexes.blockMap.get(indexes.sections.get(composerBlock.id) ?? "")?.text ?? composerBlock.kind)
      : "";

  const imageModalBlock = imageModal && indexes ? indexes.blockMap.get(imageModal.blockId) ?? null : null;
  const imageModalAsset = imageModalBlock?.resource_id && indexes ? indexes.assetMap.get(imageModalBlock.resource_id) ?? null : null;
  const imageModalComments = useMemo(
    () =>
      imageModalBlock
        ? comments.filter((c) => c.anchor.kind === "image" && c.anchor.block_id === imageModalBlock.id)
        : [],
    [comments, imageModalBlock],
  );

  const formulaSourceBlock = formulaSourceBlockId && indexes ? indexes.blockMap.get(formulaSourceBlockId) ?? null : null;

  const draftStatusText = !storageAvailable
    ? "仅内存暂存"
    : draftDirty
      ? "正在保存…"
      : exportRevision > 0
        ? `已提交 #${exportRevision}`
        : "草稿已保存";

  return (
    <Tooltip.Provider>
      <header className="app-header">
        <div className="header-left">
          <div className="brand" id="brandSlot">
            <BrandMark />
          </div>
          <span className="header-divider" aria-hidden="true" />
          <div className="doc-title-group">
            <h1 className="doc-title" id="doc" title={workspace?.title ?? "文稿审阅"}>
              {workspace ? workspace.title : "请导入审阅件"}
            </h1>
            {workspace && (
              <span className="badge badge-warm hide-narrow" id="frozen-pill" title={`冻结快照 ${workspace.snapshot_id}`}>
                <Lock size={11} aria-hidden="true" />
                <span>冻结</span>
              </span>
            )}
            {workspace?.round && (
              <span
                className="badge badge-warm hide-narrow"
                id="round-pill"
                title={`第 ${workspace.round.ordinal} 版 · 系列 ${workspace.round.series_id} · 版次 ${workspace.round.edition_id}`}
              >
                <Layers size={11} aria-hidden="true" />
                <span>第 {workspace.round.ordinal} 版</span>
              </span>
            )}
          </div>
          <span className="grow rs-grow" />
        </div>

        <div className="header-right">
          {sessionBridge?.draft && <DraftTransfer />}
          {workspace && !connectedDraft && (
            <span
              className={`draft-indicator${!storageAvailable ? " is-warn" : draftDirty ? " is-dirty" : ""}`}
              id="draft-indicator"
              role="status"
            >
              <span className="draft-dot" aria-hidden="true" />
              <span id="save-status">{draftStatusText}</span>
            </span>
          )}

          {sessionBridge && workspace?.round && workspace.round.ordinal > 1 &&
            <RevisionComparison key={workspace.round.edition_id} bridge={sessionBridge} round={workspace.round} />}
          {workspace && <button id="focus" type="button" className="btn btn-surface btn-sm" aria-pressed={reading} onClick={toggleReading}>
            <BookOpen size={14} />{reading ? "审阅" : "阅读"}
          </button>}
          <ThemeSwitcher />

          <label className="btn btn-surface btn-sm file-button" htmlFor="file" title="导入审阅件" hidden={Boolean(sessionBridge)}>
            <Upload size={13} aria-hidden="true" />
            <span className="hide-narrow">导入</span>
            <input ref={fileInputRef} id="file" aria-label="导入审阅件" type="file" accept="application/json,.json" />
          </label>

          <TooltipButton
            id="details"
            className="icon-btn"
            label="审阅信息"
            disabled={!workspace}
            onClick={() => setInfoOpen(true)}
          >
            <Info size={15} />
          </TooltipButton>

          <TooltipButton
            className="icon-btn hide-narrow"
            label="快捷键"
            shortcut="?"
            disabled={!workspace}
            onClick={() => setShortcutsOpen(true)}
          >
            <Keyboard size={15} />
          </TooltipButton>

          <TooltipButton id="undo" className="icon-btn hide-narrow" label="撤销" shortcut="⌘Z" disabled={!canUndo} onClick={undo}>
            <Undo2 size={15} />
          </TooltipButton>
          <TooltipButton id="redo" className="icon-btn hide-narrow" label="重做" shortcut="⇧⌘Z" disabled={!canRedo} onClick={redo}>
            <Redo2 size={15} />
          </TooltipButton>

          <TooltipButton
            id="openL"
            className={`icon-btn hide-narrow${leftOpen ? " on" : ""}`}
            label="目录与检索"
            disabled={!workspace}
            onClick={() => setLeftOpen((v) => !v)}
          >
            <PanelLeft size={15} />
          </TooltipButton>
          <TooltipButton
            id="openR"
            className={`icon-btn hide-narrow${rightOpen ? " on" : ""}`}
            label={chat.available ? "批注与讨论" : "批注面板"}
            disabled={!workspace}
            onClick={() => setRightOpen((v) => !v)}
          >
            <PanelRight size={15} />
            {chat.unread && <span className="overall-dot" aria-label="讨论有新回复" />}
          </TooltipButton>

          <button
            type="button"
            className={`btn btn-sm ${sessionBridge ? "btn-secondary hide-narrow" : "btn-primary"}`}
            aria-label="备用下载"
            id="download"
            disabled={!workspace || submitting}
            onClick={() => requestExport("download")}
          >
            <Download size={13} aria-hidden="true" />
            <span className="hide-narrow">备用下载</span>
          </button>

          {sessionBridge && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              id="export"
              disabled={!workspace || submitting}
              onClick={() => requestExport("submit")}
            >
              <Send size={13} aria-hidden="true" />
              <span>{submitting ? "提交中…" : "提交结果"}</span>
            </button>
          )}
        </div>
      </header>

      <div className="status-banners" id="status-banners">
        <div className="status-banner is-warn" id="banner" role="alert" hidden={storageAvailable}>
          <div className="status-banner-main">
            <AlertTriangle size={15} aria-hidden="true" />
            <span id="banner-text">当前浏览器存储不可用，草稿仅暂存于内存；仍可直接提交或下载备用结果。</span>
          </div>
          <div className="status-banner-actions">
            <button type="button" className="btn btn-surface btn-xs" id="banner-download" onClick={() => requestExport("download")}>
              下载备用结果
            </button>
          </div>
        </div>

        <div className="status-banner is-success" id="submit-banner" role="status" hidden={!submittedBanner}>
          <div className="status-banner-main">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span id="submit-banner-title">已提交结果 #{submittedBanner?.revision ?? 0}</span>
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

      {!workspace ? (
        <div className="v2-empty-landing">
          <div className="empty-state-icon">
            <Upload size={18} />
          </div>
          <div className="empty-state-title">打开冻结审阅工作区</div>
          <div className="empty-state-desc">请选择由 Agent 准备的 review-workspace.v2 JSON 文件。</div>
          <label className="btn btn-primary btn-sm file-button" htmlFor="file">
            <Upload size={14} aria-hidden="true" />
            <span>选择工作区文件</span>
          </label>
        </div>
      ) : (
        <ResizableWorkspace
          id="layout"
          prefsScope="v2"
          defaultLeftWidth={226}
          defaultRightWidth={326}
          leftOpen={leftOpen}
          rightOpen={rightOpen}
          isNarrow={isNarrow}
          onCloseMobileDrawers={() => {
            setLeftOpen(false);
            setRightOpen(false);
          }}
          leftAriaLabel="文档目录与搜索"
          centerAriaLabel="稿件阅读区"
          rightAriaLabel={chat.available ? "批注与讨论" : "批注"}
          leftPane={
            <TocRail
              key={readingKey}
              storageKey={readingKey}
              current={current}
              searchHitBlocks={searchHitBlocks}
              onJumpToBlock={jumpToBlock}
              onCloseRail={() => setLeftOpen(false)}
            />
          }
          centerPane={
            <PaperReader
              onPdfJump={jumpToBlock}
              marksByBlock={marksByBlock}
              currentHitBlockId={currentHitBlockId}
              flashingBlockId={flashingBlockId}
              activeListIndex={activeListIndex}
              listedCount={shownEntries.length}
              isFocusMode={reading}
              scrollRef={scrollRef}
              paperRef={paperRef}
              onToggleFocus={toggleReading}
              onJumpCitation={jumpToBlock}
              onStepAnnotation={stepAnnotation}
              onReturnPosition={() => {
                const point = popScrollStop();
                if (point) go(point.block, true, point, true);
              }}
              onAddWhole={openComposerForWhole}
              onDiscussBlock={canDiscuss ? discussBlock : undefined}
              onOpenMarks={handleOpenMarks}
              onOpenObjectMenu={handleOpenObjectMenu}
              registerBlockEl={registerBlockEl}
            />
          }
          rightPane={
            <AnnotationRail
              paperRef={paperRef}
              isNarrow={isNarrow}
              getBlockWrap={getBlockWrap}
              discussion={chat.available ? {
                open: discussing, unread: chat.unread, toggle: setDiscussing, start: canDiscuss ? discussEntry : undefined,
                panel: <DiscussionPanel
                  request={chat.request} eligible={chat.eligible} revise={chat.revise}
                  targets={chat.targets} parentId={chat.parentId} turns={chat.turns}
                  status={chat.status} waiting={chat.waiting} busy={chat.busy} sending={chat.sending} sendFailed={chat.sendFailed}
                  onAsk={chat.ask} onLocate={locateDiscussion}
                  onRemoveTarget={chat.removeTarget} onNewTopic={chat.clearTopic} onFollowUp={chat.followUp}
                  onSave={(savedTarget, body) => {
                    if (!saveComposer({ anchor: savedTarget.anchor, body })) return false;
                    setDiscussing(false);
                    locateDiscussion(savedTarget);
                    notifyToast("已保存为我的批注");
                    return true;
                  }}
                  onRetry={chat.retry} onEnd={() => setConfirmEnd(true)}
                />,
              } : undefined}
              allEntries={allEntries}
              shownEntries={shownEntries}
              isForcedShown={isForcedShown}
              cardsContainerRef={cardsContainerRef}
              searchInputRef={cardSearchInputRef}
              onActivateFromRail={(id) => activateAnnotation(id, false)}
              onCloseRail={() => setRightOpen(false)}
            />
          }
          mobileNav={[
            {
              id: "mnav-toc",
              label: "目录",
              icon: <ListTree size={17} />,
              active: leftOpen,
              onClick: () => {
                setLeftOpen((v) => !v);
                setRightOpen(false);
              },
            },
            {
              id: "mnav-doc",
              label: "正文",
              icon: <BookOpen size={17} />,
              active: !leftOpen && !rightOpen,
              onClick: () => {
                setLeftOpen(false);
                setRightOpen(false);
              },
            },
            {
              id: "mnav-ann",
              label: `批注 (${allEntries.length})`,
              icon: <MessageSquare size={17} />,
              active: rightOpen && !discussing,
              onClick: () => {
                setRightOpen(!rightOpen || discussing);
                setDiscussing(false);
                setLeftOpen(false);
              },
            },
            ...(chat.available ? [{
              id: "mnav-discuss", label: chat.unread ? "讨论 ·" : "讨论", icon: <MessageCircle size={17} />,
              active: rightOpen && discussing,
              onClick: () => {
                setRightOpen(!rightOpen || !discussing);
                setDiscussing(true);
                setLeftOpen(false);
              },
            }] : []),
          ]}
        />
      )}

      <FloatingSelectionBar
        id="selection-action"
        contextElement={paperRef.current}
        label={composer?.reselecting ? "确认范围" : "添加批注"}
        onDiscuss={canDiscuss && !composer?.reselecting ? () => activateSelection(true) : undefined}
        open={Boolean(pendingSelection && (!composer || composer.reselecting) && !(isNarrow && (leftOpen || rightOpen)))}
        getReferenceRect={getSelectionRect}
        onActivate={() => activateSelection()}
        onBlurEmpty={() => {
          const sel = window.getSelection();
          if (!sel || sel.isCollapsed || sel.rangeCount === 0) setPendingSelection(null);
        }}
      />

      {composer?.reselecting && (
        <button type="button" className="btn btn-surface cancel-reselect" onClick={() => {
          window.getSelection()?.removeAllRanges();
          setPendingSelection(null);
          setComposerReselecting(false);
        }}>取消重选</button>
      )}
      <FloatingComposer
        open={Boolean(composer && !composer.reselecting)}
        locationLabel={composerSectionLabel}
        quote={composer?.anchor.exact_quote ?? ""}
        body={composer?.body ?? ""}
        canSubmit={Boolean(composer?.body.trim() && composerValid)}
        rangeControls={
          composer && composerBlock
            ? {
                visible: !WHOLE_KINDS.has(composerBlock.kind) || composer.anchor.kind === "text",
                statusText: composerValid
                    ? composer.anchor.kind === "whole"
                      ? `整段 · ${composer.anchor.exact_quote.length} 字`
                      : `选区 · ${composer.anchor.exact_quote.length} 字`
                    : "范围无效",
                showDragTip: composer.anchor.kind === "text" && !multiParagraph,
                canWhole: !multiParagraph &&
                  composer.anchor.kind !== "whole" &&
                  !(
                    workspace &&
                    composer.anchor.kind === "text" &&
                    composerBlock.flow !== undefined &&
                    JSON.stringify(composer.anchor) ===
                      JSON.stringify(makeWholeFlowTextAnchor(workspace.document.blocks, composerBlock.id, workspace.snapshot_id))
                  ),
                canReset: JSON.stringify(composer.anchor) !== JSON.stringify(composer.originalAnchor),
                onWhole: () => {
                  if (!workspace || !composerBlock) return;
                  const wholeFlow = makeWholeFlowTextAnchor(workspace.document.blocks, composerBlock.id, workspace.snapshot_id);
                  setComposerAnchor(wholeFlow ?? makeWholeAnchor(composerBlock, workspace.snapshot_id), true);
                },
                onReselect: () => {
                  window.getSelection()?.removeAllRanges();
                  setComposerReselecting(true);
                  notifyToast("重新划选正文后，点击「确认范围」。");
                },
                onReset: () => setComposerAnchor(composer.originalAnchor, true),
              }
            : undefined
        }
        getReferenceRect={getComposerRect}
        onBodyChange={setComposerBody}
        onSubmit={() => {
          const saved = saveComposer();
          if (saved) activateAnnotation(saved.comment_id, true);
        }}
        onCancel={() => {
          window.getSelection()?.removeAllRanges();
          closeComposer(true);
        }}
      />

      <RangeHandles multiParagraph={multiParagraph} getBlockWrap={getBlockWrap} scrollContainer={scrollRef.current} />

      <FloatingOverlapMenu
        open={menuState.open}
        title={menuState.title}
        actions={menuState.actions}
        anchorRect={menuState.rect}
        onClose={() => setMenuState((m) => ({ ...m, open: false }))}
      />

      <ImageAnnotatorModal
        open={Boolean(imageModalBlock && imageModalAsset)}
        block={imageModalBlock}
        asset={imageModalAsset}
        comments={imageModalComments}
        initialSelectedId={imageModal?.selectedCommentId ?? null}
        canUndo={canUndo}
        canRedo={canRedo}
        canDiscuss={chat.available}
        onClose={closeImageModal}
        onUndo={undo}
        onRedo={redo}
        onCreateMarkComment={(mark, body) => (imageModalBlock ? createImageMarkComment(imageModalBlock.id, mark, body) : "")}
        onUpdateMarkComment={updateImageMarkComment}
        onDeleteMarkComment={removeComment}
        onDiscussComment={(comment) => {
          if (!workspace || !chat.available) return;
          closeImageModal();
          startDiscussion(comment.anchor, { user_note: comment.body });
        }}
      />

      <Dialog.Root open={Boolean(formulaSourceBlock)} onOpenChange={(next) => !next && setFormulaSourceBlockId(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="rs-dialog-overlay" />
          <Dialog.Content className="rs-dialog-content" aria-describedby={undefined}>
            <div className="rs-dialog-head">
              <Dialog.Title className="rs-dialog-title">公式源码</Dialog.Title>
              <Dialog.Close asChild>
                <button type="button" className="icon-btn" aria-label="关闭">
                  <X size={15} />
                </button>
              </Dialog.Close>
            </div>
            <div className="rs-dialog-body">
              <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
                {formulaSourceBlock?.text ?? ""}
              </pre>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog open={confirmEnd} onOpenChange={setConfirmEnd} title="结束讨论？"
        description="结束后不能继续提问。已有回复仍可转为批注，审阅结果不会自动提交。"
        confirmLabel="结束讨论" onConfirm={() => void chat.end()} />
      <InfoDialog open={infoOpen} onOpenChange={setInfoOpen} />
      {previewMode && <RoundSubmissionPreview
        mode={previewMode}
        onOpenChange={(open) => { if (!open) setPreviewMode(null); }}
        onCorrect={handlePreviewCorrect}
      />}
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} shortcuts={canDiscuss
        ? [...V2_SHORTCUTS, { action: "讨论选区或当前段落", keys: "d" }, { action: "发送问题", keys: "Ctrl/⌘Enter" }]
        : V2_SHORTCUTS} />
      <ToastViewport />
    </Tooltip.Provider>
  );
}
