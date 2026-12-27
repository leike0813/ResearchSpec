import { checkTextAnchorSpan, documentSide, getFlowGroup, type SpanBlock, type SpanDocument, type TextSpanAnchor } from "./flow-span.js";

type DiscussionTarget = ({ kind: "text" } & TextSpanAnchor) | { kind: "whole" | "image"; block_id: string };

// The browser preview and the coordinator event must quote the same frozen paragraphs.
export function discussionContext(doc: SpanDocument & { blocks: SpanBlock[] }, target: DiscussionTarget) {
  const index = doc.blocks.findIndex(block => block.id === target.block_id);
  if (index < 0) throw new Error("Unknown discussion target");
  let paragraph: string;
  if (target.kind === "text") {
    const checked = checkTextAnchorSpan(doc.blocks, target, { allowAdjacentParagraphs: true, document: doc });
    if (!checked.ok) throw new Error(checked.error);
    paragraph = checked.span.paragraph;
  } else {
    paragraph = getFlowGroup(doc.blocks, target.block_id).map(block => block.text).join("");
  }
  const side = documentSide(doc, target.block_id);
  let heading = index;
  while (heading >= 0 && doc.blocks[heading]?.kind !== "heading") heading--;
  return { paragraph, side, label: doc.blocks[heading]?.text || "正文" };
}
