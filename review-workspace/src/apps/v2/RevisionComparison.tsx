import * as Dialog from "@radix-ui/react-dialog";
import { Columns2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { compareBlocks, type ComparisonGroup } from "../../core/diff";
import type { EditionLabel, EditionView, ReviewBlock, ReviewSessionBridge } from "../../core/types";
import type { Evidence, ReviewRound, RoundIssue } from "../../../../src/review-workspace/round-contract";
import { RoundAnswer } from "./AnnotationCard";

type Props = { bridge: ReviewSessionBridge; round: ReviewRound };
type Pair = [string, string];
type Views = [EditionView, EditionView];
const kinds = { added: "新增", removed: "删除", changed: "修改", equal: "未改", uncertain: "对应不确定" };
const positions = [0, 1] as const;
const label = (e: EditionLabel) => "第 " + e.ordinal + " 版";
const sideLabel = (side: EditionView["sides"][number]) => [side.role, side.language].filter(Boolean).join(" · ");

export function RevisionComparison(props: Props) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>
      <button className="btn btn-surface btn-sm" id="compare-editions" aria-label="版本对比" title="版本对比">
        <Columns2 size={14} /><span className="hide-narrow">对比</span>
      </button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="rs-dialog-overlay" />
      <Dialog.Content id="revision-comparison" className="rs-dialog-content is-wide" aria-describedby={undefined}>
        <div className="rs-dialog-head">
          <Dialog.Title className="rs-dialog-title">版本对比 · 只读</Dialog.Title>
          <Dialog.Close className="btn btn-surface btn-sm">返回当前稿</Dialog.Close>
        </div>
        <SharedPair {...props} />
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function SharedPair({ bridge, round }: Props) {
  const [catalog, setCatalog] = useState<EditionLabel[]>([]);
  const [pair, setPair] = useState<Pair>();
  const [issue, setIssue] = useState<RoundIssue>();
  const [views, setViews] = useState<Views>();
  const [error, setError] = useState("");
  const response = issue?.response;
  const left = response?.baseline_id ?? pair?.[0];
  const right = response?.target_id ?? pair?.[1];
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer = 0;
    let scope = "";
    const check = async () => {
      try {
        const editions = await bridge.history(undefined, signal);
        if (signal.aborted) return;
        const current = JSON.stringify(editions);
        if (scope && current !== scope) throw new Error();
        if (!scope) {
          scope = current;
          const previous = editions.at(-2);
          if (!previous || editions.at(-1)?.edition_id !== round.edition_id) throw new Error();
          setCatalog(editions);
          setPair([previous.edition_id, round.edition_id]);
        }
        timer = window.setTimeout(check, 5000);
      } catch {
        if (!signal.aborted) {
          setCatalog([]);
          setPair(undefined);
          setIssue(undefined);
          setViews(undefined);
          setError("当前没有可用的版本对。请确认主机共享范围后重新打开。");
        }
      }
    };
    void check();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [bridge, round]);
  const selected = catalog.some(e => e.edition_id === left) && catalog.some(e => e.edition_id === right);
  useEffect(() => {
    setViews(undefined);
    if (!left || !right || !selected) return;
    const controller = new AbortController();
    const { signal } = controller;
    setError("");
    void Promise.all([bridge.history(left, signal), bridge.history(right, signal)]).then(data => {
      if (!signal.aborted && data[0].edition_id === left && data[1].edition_id === right) setViews(data);
    }).catch(() => {
      if (!signal.aborted) setError("版本不可用，请检查授权和冻结稿。");
    });
    return () => controller.abort();
  }, [bridge, left, right, selected]);

  return <>
    {pair && <div className="edition-tools">
      {positions.map(i => <select key={i} aria-label={i ? "对照版本" : "基准版本"} disabled={!!issue}
        value={i ? right : left} onChange={event => setPair(i ? [pair[0], event.target.value] : [event.target.value, pair[1]])}>
        {catalog.map(entry => <option key={entry.edition_id} value={entry.edition_id}
          disabled={entry.edition_id === pair[1-i]}>{label(entry)}</option>)}
      </select>)}
      {!issue && <button className="btn btn-sm btn-surface" onClick={() => setPair([pair[1], pair[0]])}>交换方向</button>}
      {round.issues.length > 0 && <select aria-label="按意见核查" value={issue?.issue_id ?? ""}
        onChange={event => setIssue(round.issues.find(item => item.issue_id === event.target.value))}>
        <option value="">按意见核查</option>
        {round.issues.map((item, i) => <option key={item.issue_id} value={item.issue_id}>#{i + 1} {item.body.slice(0, 34)}</option>)}
      </select>}
      {issue && <button className="btn btn-sm btn-surface" onClick={() => setIssue(undefined)}>返回原对比</button>}
    </div>}
    {issue && <div className="edition-issue"><strong>{issue.body}</strong><RoundAnswer issue={issue} expanded={false} />
      {!selected ? <p>答复引用的版本未共享，不能用其他版本代替。</p>
        : response?.before || response?.after ? <p>原稿 · {response.before?.quote ?? "未定位"} / 修订稿 · {response.after?.quote ?? "未定位"}</p> : <p>没有双侧定位，可阅读全文核查。</p>}
    </div>}
    {selected && views && views[0].edition_id === left && views[1].edition_id === right ?
      <CompareReader key={issue?.issue_id} views={views} issue={issue} /> :
      <p role="status" className="rs-dialog-body">{pair && !selected ? "请返回原对比或联系主机共享所需版本。" : error || "正在读取冻结稿…"}</p>}
  </>;
}

function locate(view: EditionView, evidence?: Evidence) {
  const at = view.blocks.findIndex(b => b.id === evidence?.block_id);
  return view.sides[1] && at >= view.sides[1].offset ? 1 : 0;
}

function CompareReader({ views, issue }: { views: Views; issue?: RoundIssue }) {
  const answer = issue?.response;
  const [sides, setSides] = useState(() => [locate(views[0], answer?.before), locate(views[1], answer?.after)]);
  const [inline, setInline] = useState(false);
  const [only, setOnly] = useState(false);

  const scroll = useRef<HTMLDivElement>(null);
  const groups = useMemo<ComparisonGroup[]>(() => {
    const material = (i: 0 | 1) => {
      const view = views[i], side = sides[i]!;
      return view.blocks.slice(view.sides[side]!.offset, view.sides[side+1]?.offset);
    };
    const a = material(0), b = material(1);
    if (sideLabel(views[0].sides[sides[0]!]!) !== sideLabel(views[1].sides[sides[1]!]!))
      return [{ before: a, after: b, kind: "uncertain", reason: "稿件侧或语言不同，分别阅读" } satisfies ComparisonGroup];
    return compareBlocks(a, b);
  }, [views, sides]);
  const [focusSide, setFocusSide] = useState<number>();
  const [position, setPosition] = useState(() => Math.max(0, groups.findIndex(g =>
    g.before.some(b => b.id === answer?.before?.block_id) || g.after.some(b => b.id === answer?.after?.block_id))));
  const changes = useMemo(() => groups.flatMap((g, i) => g.kind === "equal" ? [] : [i]), [groups]);
  const from = only ? 0 : Math.max(0, position - 2);
  const list = only ? changes.filter(i => i >= position).slice(0, 30) : groups.slice(from, from + 30).map((_, i) => i + from);
  const move = (i: number, side?: number) => {
    setFocusSide(side);
    setPosition(i);
    if (position !== i) scroll.current?.scrollTo(0, 0);
  };
  const evidence = [answer?.before, answer?.after];
  const targets = positions.map(i => groups.findIndex(group =>
    (i ? group.after : group.before).some(b => b.id === evidence[i]?.block_id)));
  const previous = changes.filter(i => i < position).at(-1);
  const next = changes.find(i => i > position);
  useEffect(() => {
    const el = scroll.current?.querySelector<HTMLElement>("[data-current=true]");
    const pane = focusSide === undefined ? el : el?.querySelector<HTMLElement>(".edition-panes")?.children[focusSide];
    (pane?.querySelector("mark") ?? pane ?? el)?.scrollIntoView({ block: "nearest" });
  }, [position, only, groups, focusSide]);
  return <>
    <div className="edition-tools">
      {positions.map(i => views[i].sides.length > 1 && <select key={i} aria-label={label(views[i]) + "稿件侧"}
        value={sides[i]} onChange={event => { setSides(sides.map((s, j) => i === j ? Number(event.target.value) : s)); move(0); }}>
        {views[i].sides.map((s, n) => <option key={n} value={n}>{sideLabel(s)}</option>)}
      </select>)}
      <label><input type="checkbox" checked={inline} onChange={() => setInline(!inline)} />行内增删</label>
      <label><input type="checkbox" checked={only} onChange={() => { setOnly(!only); move(only ? 0 : changes[0] ?? 0); }} />仅看变化</label>
      <span role="status">{changes.length} 处变化或待核查</span>
      <button className="btn btn-surface btn-sm" disabled={previous === undefined} onClick={() => move(previous!)}>上一处</button>
      <button className="btn btn-surface btn-sm" disabled={next === undefined} onClick={() => move(next!)}>下一处</button>
      {issue && positions.map(i => <button key={i} className="btn btn-surface btn-sm" disabled={targets[i] === -1}
        onClick={() => { setOnly(false); setInline(false); move(targets[i]!, i); }}>{i ? "修订稿" : "原稿"}{targets[i] === -1 ? "未定位" : "定位"}</button>)}
      {answer?.before && answer.before.quote === answer.after?.quote && <strong>所引文字未改</strong>}
    </div>
    <div className="rs-dialog-body edition-scroll" ref={scroll} tabIndex={0} aria-label="对比正文">
      {!list.length && <p>未发现变化，可取消筛选阅读全文。</p>}
      {from > 0 && !only && <button className="btn btn-sm" onClick={() => move(Math.max(0, from - 28))}>前文</button>}
      {list.map(n => {
        const group: ComparisonGroup = groups[n]!;
        const spans = group.segments;
        return <section className="edition-group" key={sides.join("-") + ":" + n + ":" + (position === n ? focusSide : "")} data-current={position === n}>
          <div className="edition-caption">{kinds[group.kind]} {group.reason}
            {only && <button className="btn btn-sm" onClick={() => { setOnly(false); move(n); }}>查看上下文</button>}
          </div>
          {inline && (group.kind === "added" || group.kind === "removed") ?
            <div className="edition-text">
              <small>{label(views[group.kind === "added" ? 1 : 0])}</small>
              {group.kind === "added"
                ? <ins><Blocks blocks={group.after} view={views[1]} evidence={evidence[1]} /></ins>
                : <del><Blocks blocks={group.before} view={views[0]} evidence={evidence[0]} /></del>}
            </div> : inline && spans?.length ? <div className="edition-text">
            <small>{label(views[0])} → {label(views[1])}</small>
            <Segments group={group} />
          </div> : <div className="edition-panes">
            {positions.map(i => <div className="edition-text" key={i}>
              <small>{label(views[i])} · {sideLabel(views[i].sides[sides[i]!]!)}</small>
              {spans?.length ? <Segments group={group} side={i} /> :
                <Blocks blocks={i ? group.after : group.before} view={views[i]} evidence={evidence[i]} />}
            </div>)}
          </div>}
        </section>;
      })}
      {!only && from + list.length < groups.length && <button className="btn btn-sm" onClick={() => move(from + list.length)}>后文</button>}
      {only && changes.some(i => i > (list.at(-1) ?? -1)) &&
        <button className="btn btn-sm" onClick={() => move(changes.find(i => i > list.at(-1)!)!)}>更多变化</button>}
    </div>
  </>;
}

function Segments({ group, side }: { group: ComparisonGroup; side?: number }) {
  return <p>{group.segments?.map(({ kind, text }, n) => kind === "equal" ? text :
    kind === "added" ? side !== 0 && <ins key={n} aria-label={"新增 " + text}>{text}</ins> :
    side !== 1 && <del key={n} aria-label={"删除 " + text}>{text}</del>)}</p>;
}

function Blocks({ blocks, view, evidence }: { blocks: ReviewBlock[]; view: EditionView; evidence?: Evidence }) {
  const at = evidence ? blocks.findIndex(b => b.id === evidence.block_id) : -1;
  const [start, setStart] = useState(Math.max(0, at - 2));
  return <>
    {!blocks.length && <p>—</p>}
    {start > 0 && <button className="btn btn-sm" onClick={() => setStart(Math.max(0, start - 30))}>前文</button>}
    {blocks.slice(start, start + 30).map(block => {
      const data = block.resource_id && view.images[block.resource_id];
      const page = view.pages.find(p => p.image_id === block.id);
      return <div key={block.id}>
        {block.kind === "image" && (data ? <img loading="lazy" src={data} alt={block.text} /> : <span>图像不可用</span>)}
        {page && <small>第 {page.number} 页 · 页面并列，未细比</small>}
        {block.table && <small>表格 · 第 {block.table.row + 1} 行 {block.table.column + 1} 列</small>}
        <p>{block.id === evidence?.block_id ? <mark>{block.text}</mark> : block.text || "（空段）"}</p>
      </div>;
    })}
    {blocks.length > start + 30 && <button className="btn btn-sm" onClick={() => setStart(start + 30)}>后文（余 {blocks.length-start-30} 段）</button>}
  </>;
}
