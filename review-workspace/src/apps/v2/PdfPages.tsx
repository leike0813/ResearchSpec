import { Fragment, useEffect, useMemo, useState } from "react";
import type { PdfPage } from "../../../../src/review-workspace/pdf-contract";
import { MarkSvgLayer } from "../../kit/image-annotator/MarkSvgLayer";
import { findSearchRanges, renderSegmentedText } from "./BlockView";
import type { PaperReaderProps } from "./PaperReader";
import { useV2Store } from "./store";
import "./pdf.css";

type Props = Pick<PaperReaderProps, "marksByBlock" | "currentHitBlockId" | "registerBlockEl" | "onOpenMarks" | "onDiscussBlock">;
export type PdfFit = "width" | "page" | number;

function pageWidth(page: PdfPage, fit: PdfFit) {
  if (fit === "width") return "100%";
  if (fit === "page") return `min(100%, calc((100cqh - 42px) * ${page.width / page.height}))`;
  return page.width * 96 / 72 * fit / 100 + "px";
}

// Only the invisible selection surface uses a browser font. The visible glyphs are frozen.
function textLayout(page: PdfPage, blocks: Map<string, { text: string }>) {
  const canvas = document.createElement("canvas").getContext("2d")!;
  canvas.font = "100px sans-serif";
  const byBlock = new Map<string, { start: number; end: number; style: React.CSSProperties }[]>();
  for (const word of page.words) {
    const { block_id, start, end, x, y, width, height } = word;
    const text = blocks.get(block_id)!.text.slice(start, end);
    const measured = canvas.measureText(text).width / 100 || 1;
    const vertical = page.rotation === 90 || page.rotation === 270;
    const w = width * page.width, h = height * page.height;
    const size = vertical ? w : h;
    const list = byBlock.get(block_id) ?? [];
    list.push({ start, end, style: {
      left: (x + (page.rotation === 90 || page.rotation === 180 ? width : 0)) * 100 + "%",
      top: (y + (page.rotation >= 180 ? height : 0)) * 100 + "%",
      fontSize: size / page.height * 100 + "cqh",
      transform: `rotate(${page.rotation}deg) scaleX(${(vertical ? h : w) / (size * measured)})`,
    } });
    byBlock.set(block_id, list);
  }
  return byBlock;
}

function PageLayer({ page, marksByBlock, registerBlockEl, onOpenMarks, currentHitBlockId }: Props & { page: PdfPage }) {
  const indexes = useV2Store(s => s.indexes)!;
  const query = useV2Store(s => s.docSearch.trim());
  const comments = useV2Store(s => s.comments);
  const layout = useMemo(() => textLayout(page, indexes.blockMap), [page, indexes]);
  const pageImageComments = useMemo(
    () => comments.filter((c) => c.anchor.kind === "image" && c.anchor.block_id === page.image_id),
    [comments, page.image_id],
  );
  const asset = indexes.assetMap.get(page.image_id)!;
  return <>
    <img alt="" draggable={false} src={"data:image/jpeg;base64," + asset.base64} />
    {page.text_ids.map(id => {
      const block = indexes.blockMap.get(id)!;
      const hits = findSearchRanges(block.text, query);
      const marks = marksByBlock.get(id) ?? [];
      const words = layout.get(id)!;
      return <div key={id} data-block-id={id} data-block-wrap={id} className="pdf-block"
        ref={el => registerBlockEl(id, el)}>
        <span tabIndex={0} data-block-id={id} data-text-target="">
          {words.map(({ start, end, style }, i) => <Fragment key={start}>
            {block.text.slice(words[i - 1]?.end ?? 0, start)}
            <span className="pdf-word" style={style}>{marks.length || hits.length
              ? renderSegmentedText(block, marks, [], query, currentHitBlockId === id, onOpenMarks, { start, end, hits })
              : block.text.slice(start, end)}</span>
          </Fragment>)}
          {block.text.slice(words.at(-1)!.end)}
        </span>
      </div>;
    })}
    {pageImageComments.length > 0 && <MarkSvgLayer stageSize={page} comments={pageImageComments} readOnly />}
  </>;
}

export function PdfPages({ fit, scrollRef, ...props }: Props & Pick<PaperReaderProps, "scrollRef"> & { fit: PdfFit }) {
  const indexes = useV2Store(s => s.indexes)!;
  const pdf = useV2Store(s => s.workspace!.document.pdf)!;
  const current = useV2Store(s => s.pdfPage);
  const editor = useV2Store(s => s.composer?.anchor);
  const selection = useV2Store(s => s.pendingSelection?.anchor);
  const open = useV2Store(s => s.openImageModal);
  const [visible, setVisible] = useState(new Set<number>());
  const [plain, setPlain] = useState(new Set<number>());
  const [failed, setFailed] = useState(new Set<number>());
  useEffect(() => {
    const root = scrollRef.current!;
    const observer = new IntersectionObserver(entries => {
      setVisible(old => {
        const next = new Set(old);
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset.page);
          if (entry.isIntersecting) next.add(n);
          else next.delete(n);
        }
        return next;
      });
    }, { root });
    root.querySelectorAll(".pdf-page").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [pdf, scrollRef]);

  return pdf.pages.map(page => {
    const { number: n, image_id: id } = page;
    const image = indexes.blockMap.get(id)!;
    const loaded = visible.has(n) || visible.has(n - 1) || visible.has(n + 1) || current === n ||
      [editor, selection].some(a => a && (indexes.pdfPages.get(a.block_id) === n ||
        (a.kind === "text" && a.end_block_id && indexes.pdfPages.get(a.end_block_id) === n)));
    const available = indexes.assetMap.has(id) && !failed.has(n);
    const showImage = available && !plain.has(n);
    return <section key={id} className="pdf-sheet" style={{ width: pageWidth(page, fit) }} aria-label={`第 ${n} 页`}>
      <div className="pdf-tools">
        <span>第 {n} 页</span>
        {!available ? <span role="status">缺少原页图，请打开完整审阅 HTML</span>
          : image.note || (page.ambiguous ? "阅读顺序不确定，请分区选择" : !page.words.length ? "本页无文字层" : "")}
        {available && image.note && page.words.length > 0 && <button type="button" className="btn btn-xs btn-ghost"
          onClick={() => setPlain(old => {
            const next = new Set(old);
            if (!next.delete(n)) next.add(n);
            return next;
          })}>{showImage ? "查看提取文字" : "返回原页"}</button>}
        {showImage && <button className="btn btn-xs btn-surface" type="button" onClick={() => open(id)}>区域批注</button>}
        {props.onDiscussBlock && <button type="button" className="btn btn-xs btn-ghost" onClick={() => props.onDiscussBlock?.(id)}>讨论此页</button>}
      </div>
      <div className="pdf-page" tabIndex={-1} data-page={n} data-block-wrap={id} data-block-id={id}
        ref={el => props.registerBlockEl(id, el)} onError={() => setFailed(old => new Set(old).add(n))}
        style={{ aspectRatio: showImage ? page.width + " / " + page.height : undefined }}>
        {showImage ? loaded && <PageLayer page={page} {...props} /> : <>
          {!page.text_ids.length && <p>{image.text}</p>}
          {page.text_ids.map(blockId => <div key={blockId} data-block-id={blockId} data-block-wrap={blockId}
            ref={el => props.registerBlockEl(blockId, el)}>
            <p data-text-target="" data-block-id={blockId} tabIndex={0}>{renderSegmentedText(indexes.blockMap.get(blockId)!,
              props.marksByBlock.get(blockId) ?? [], [], useV2Store.getState().docSearch.trim(), props.currentHitBlockId === blockId, props.onOpenMarks)}</p>
          </div>)}
        </>}
      </div>
    </section>;
  });
}
