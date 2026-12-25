import { stringify } from "yaml";

export const RESEARCH_SCHEMA = {
  name: "academic-research",
  version: 1,
  description: "Stable commitments for academic research and manuscript delivery.",
} as const;

function paths<const T extends string>(path: T) {
  const workspacePath = `specs/${path}`;
  return { path, workspacePath, projectPath: `researchspec/${workspacePath}` };
}

export const RESEARCH_SPECS = {
  project: {
    ...paths("project.md"),
    description: "Research question, scope, methodological stance and expected contribution.",
    when_to_use: "Defining or revisiting the research direction, boundaries, methods or contribution.",
    instruction: "Preserve the project ID and frontmatter. Describe confirmed goals, boundaries, method and intended contribution in free Markdown. Keep candidate questions in local work records and current progress and file links in RESEARCH.md.",
    template: `---
schema_version: "2"
project_id: project
---

# Project intent

## Research question

## Scope and boundaries

## Method stance

## Expected contribution
`,
  },
  sources: {
    ...paths("sources.yaml"),
    description: "Adopted sources, datasets and methodological evidence.",
    when_to_use: "Adopting evidence for reuse or tracing the basis of a method or claim.",
    instruction: "Keep each adopted source_id stable. Record title, source_type, known identifiers, use_scope and limits. Leave unselected search results in a bibliography or authorized library. An empty list is valid.",
    template: stringify({ schema_version: "2", sources: [] }),
  },
  claims: {
    ...paths("claims.yaml"),
    description: "Accepted claims, evidential strength, scope and limitations.",
    when_to_use: "Writing conclusions, abstracts, contributions or discussion, or responding to an evidence challenge.",
    instruction: "Preserve claim_id, agreed wording, strength, scope and limits. Check supporting_source_ids against registered sources. A user can accept a tentative claim. Evidence strength alone does not establish acceptance. Keep exploratory hypotheses in working materials.",
    template: stringify({ schema_version: "2", claims: [] }),
  },
  manuscript: {
    ...paths("manuscript.yaml"),
    description: "Manuscript requirements, structure and delivery formats.",
    when_to_use: "Choosing a venue, drafting, revising, formatting, submitting or delivering a manuscript.",
    instruction: "Record confirmed genre, title, language, audience, venue, citation and format requirements. Distinguish the working source from final delivery. QMD requires a final Quarto format. Keep section IDs stable and link only registered claim_ids. Leave undecided fields unset as in the template and candidate venues or outlines in working materials.",
    template: stringify({
      schema_version: "2",
      manuscript_id: "manuscript",
      output_type: null,
      working_title: null,
      language: null,
      audience: null,
      venue: null,
      citation_requirements: [],
      format_requirements: [],
      delivery: { working_format: null, final_output_format: null },
      outline: [],
    }),
  },
} as const;

const specIds = Object.keys(RESEARCH_SPECS) as (keyof typeof RESEARCH_SPECS)[];
export const STABLE_SPECS = Object.freeze(specIds.map(id => ({
  id, selector: `spec:${id}` as const, ...RESEARCH_SPECS[id],
})));

const stablePaths = Object.create(null) as Record<string, string>;
for (const spec of STABLE_SPECS) stablePaths[`specs.${spec.id}`] = spec.projectPath;
export const STABLE_SPEC_PATHS = Object.freeze(stablePaths);
