// Both the on-screen preview and the coordinator event refer to this frozen text.
interface TableCoords {
  id: number;
  row: number;
  column: number;
  header: boolean;
  rowspan?: number;
  colspan?: number;
}

interface Block {
  id: string;
  kind: string;
  text: string;
  flow?: number;
  source_path: string | null;
  table?: TableCoords;
}

export function sameTableCell(a: TableCoords | undefined, b: TableCoords | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.row === b.row &&
    a.column === b.column &&
    a.header === b.header &&
    a.rowspan === b.rowspan &&
    a.colspan === b.colspan
  );
}

export function getFlowGroup<T extends Block>(blocks: readonly T[], blockId: string): T[] {
  const index = blocks.findIndex((b) => b.id === blockId);
  const target = blocks[index];
  if (!target) return [];
  if (target.flow === undefined) return [target];
  let start = index;
  while (start > 0) {
    const prev = blocks[start - 1];
    if (prev?.flow !== target.flow || prev.source_path !== target.source_path || !sameTableCell(prev.table, target.table)) break;
    start -= 1;
  }
  let end = index;
  while (end + 1 < blocks.length) {
    const next = blocks[end + 1];
    if (next?.flow !== target.flow || next.source_path !== target.source_path || !sameTableCell(next.table, target.table)) break;
    end += 1;
  }
  return blocks.slice(start, end + 1);
}

interface DocumentView {
  blocks: Block[];
  comparison?: { rows: {before_block_id: string}[] };
  bilingual?: { rows: {source: string[]}[] };
}

export function discussionContext(doc: DocumentView, blockId: string) {
  const i = doc.blocks.findIndex(b => b.id === blockId);
  if (i < 0) throw new Error("Unknown discussion target");
  const paragraph = getFlowGroup(doc.blocks, blockId).map(b => b.text).join("");
  const side = doc.comparison ? (doc.comparison.rows.some(r => r.before_block_id === blockId) ? "左稿" : "右稿")
    : doc.bilingual ? (doc.bilingual.rows.some(r => r.source.includes(blockId)) ? "原文" : "译文") : undefined;
  let heading = i;
  while (heading >= 0 && doc.blocks[heading]?.kind !== "heading") heading--;
  return { paragraph, side, label: doc.blocks[heading]?.text || "正文" };
}
