# tooluniverse-gene-enrichment detailed guidance

## Sample-Level and Alternative Scoring Methods

The tools above all answer "which pathways are enriched in this ONE gene list / ranking". The six pure-compute tools below answer different questions — read the input each one actually expects before reaching for it, since they are not interchangeable despite all being "enrichment-adjacent":

| Tool | Input | Output | Answers |
|------|-------|--------|---------|
| `GSEA_prerank` | ONE ranked `{gene: score}` list + gene set(s) | ES, NES, permutation p-value, leading-edge genes per set | Same question as gseapy.prerank (is a set enriched at the top/bottom of this ranking), but pure-Python — no R, no bundled MSigDB, so you supply the gene sets yourself |
| `GSVA_score` | An expression **matrix** (genes x **samples**) + gene set(s) | One **signed** score per (gene set, sample) | Per-sample pathway activity — "is this pathway up in sample 3 relative to the cohort", not "is this pathway enriched overall" |
| `ssGSEA_score` | Same matrix input as GSVA | One **unbounded-magnitude** score per (gene set, sample) | Same per-sample question as GSVA, different math — verified live on identical input: GSVA gave a bounded, centered score (`0.5` tumor / `-1.0` normal) while ssGSEA gave a much larger-magnitude score for the same set (`6.03` tumor / `-5.86` normal). Don't compare GSVA and ssGSEA scores directly to each other — pick one method and stay with it across an analysis |
| `Activity_infer_ulm` | Per-gene statistic + a **regulatory network** (`[{source, target, weight}]`, e.g. a DoRothEA/PROGENy edge list) | Per-source (TF/pathway) activity t-value + p-value | TF/pathway activity inference — needs a network as a required input, not just a gene set; get one from `OmniPath_get_dorothea_regulon` if you don't have one |
| `Coexpression_modules` | An expression matrix only (no gene sets) | Discovered gene modules + each module's eigengene (1st-PC summary profile) | Which genes move together across samples — a WGCNA-style *discovery* tool, not a test against a known pathway |
| `DeepGO_predict_function` | A single protein **sequence** (not a gene list at all) | Predicted GO terms (BP/MF/CC) with confidence scores, per protein | Function prediction for one uncharacterized/novel sequence — use when you have a sequence and no annotation yet, not when you already have a gene list to test |

All six are pure-compute (no external API, no R) and verified live:
- `GSEA_prerank`: TOP_SET (top-ranked genes) -> ES=1.0, NES=1.77, p=0.002; BOTTOM_SET -> ES=-1.0, NES=-1.93, p=0.004 — signs and magnitudes behave as expected for a clean synthetic separation.
- `Activity_infer_ulm`: TF_A (targets among top-ranked genes) -> activity=+5.17, p=2.4e-7; TF_B (targets among bottom-ranked genes) -> activity=-5.56, p=2.7e-8.
- `Coexpression_modules`: a synthetic 8-gene/6-sample matrix with two obvious correlation blocks -> correctly recovered exactly 2 modules of 4 genes each, zero unassigned.
- `DeepGO_predict_function`: a 92-aa test sequence -> real GO term predictions (e.g. `GO:0005737` "cytoplasm", score 0.80; `GO:0005515` "protein binding", score 0.73) — confidence scores, not p-values; `threshold` (default 0.3) sets the minimum score to report.

**See**: references/tool_parameters.md for full parameter documentation of these six tools.

---

## Detailed Documentation

All detailed examples, code blocks, and advanced topics have been moved to `references/`:

- **references/ora_workflow.md** - Complete ORA examples with all databases
- **references/gsea_workflow.md** - Complete GSEA workflow with ranked lists
- **references/enrichr_guide.md** - All 225+ Enrichr libraries and usage
- **references/cross_validation.md** - Multi-source validation strategies
- **references/id_conversion.md** - Gene ID disambiguation and conversion
- **references/tool_parameters.md** - Complete tool parameter reference
- **references/organism_support.md** - Organism-specific configurations
- **references/common_patterns.md** - Detailed use case examples
- **references/troubleshooting.md** - Complete troubleshooting guide
- **references/multiple_testing.md** - Correction methods (BH, Bonferroni, BY)
- **references/report_template.md** - Standard report format

Helper scripts (PRIMARY — see top of file for full usage):
- **scripts/gseapy_enrichment_runner.py** — gseapy enrichr / prerank with tie-break + candidate-rank reporting
- **scripts/enrichgo_runner.py** — clusterProfiler enrichGO + simplify (raw and simplified frames side-by-side)
- **scripts/condition_enrichment_screen.py** — per-condition enrichment screen with keyword filter, % aggregation
- **scripts/format_enrichment_output.py** — markdown formatter for ORA/GSEA results

---

## Analysis conventions

### Tool choice: R clusterProfiler vs gseapy
- **Prefer R clusterProfiler** when the dataset folder contains an `analysis.R` / `find_*.R` script that uses `enrichGO`/`simplify`. Use **`scripts/enrichgo_runner.py`** (see top of file).
- `gseapy` is the right tool when the question explicitly references gseapy / Enrichr libraries. Use **`scripts/gseapy_enrichment_runner.py`**.
- enrichGO + `simplify(cutoff=0.7)` is NOT faithfully reproduced by gseapy — the multiple-testing denominator changes after simplify.

Required R packages: `clusterProfiler`, `org.Hs.eg.db`, `enrichplot`, `DESeq2`. Install via:
```bash
Rscript skills/evals/install_r_packages.R
```

### Simplify (`cutoff=0.7`) drops redundant terms — and changes p.adjust for kept terms
`clusterProfiler::simplify(ego, cutoff=0.7, by="p.adjust", select_fun=min)` removes redundant GO terms. **Critical: a term that survives simplification has a DIFFERENT p.adjust in the simplified table vs the raw `as.data.frame(ego)` table** because the multiple-testing correction denominator changes (fewer terms tested → smaller adjusted p-values for kept terms). When the question says "in the simplified results", "simplified GO enrichment", or "after simplify", read p.adjust from the **simplified** data frame (`as.data.frame(simplify(ego, cutoff=0.7))` or whichever object was assigned), NOT from the raw `ego`. The raw enrichGO p.adjust ≠ the simplified p.adjust for the same GO term.

If the question asks about a specific term (e.g., "neutrophil activation") and it is *not* in the simplified table, it was collapsed into a more significant parent/sibling term — do not default to a visually similar term. Inspect `as.data.frame(ego)` (the raw enrichment, before simplify) to confirm which terms were collapsed.

### Background universe matters
Some datasets provide an explicit background (e.g., `bg_ensembl.txt`, `gencode.v31.primary_assembly.genes.csv`). Use it as `universe=` to `enrichGO` — **do not substitute the DEG-tested genes as background**. Different backgrounds produce meaningfully different adjusted p-values.

### Pre-existing results in the data folder
Dataset folders may contain pre-computed enrichment-result CSVs or a notebook that has already been run. Do not take the answer from them: they may have been generated with different parameters (different DEG cutoff, different background, different simplify cutoff) than the question asks for, and copying them is not doing the analysis. Run the pipeline yourself: DESeq2 → DEG list → enrichGO → simplify → extract p-value, with the parameters the question states.

---

## Resources

For network-level analysis: [tooluniverse-network-pharmacology](../tooluniverse-network-pharmacology/SKILL.md)
For disease characterization: [tooluniverse-multiomic-disease-characterization](../tooluniverse-multiomic-disease-characterization/SKILL.md)
For spatial omics: [tooluniverse-spatial-omics-analysis](../tooluniverse-spatial-omics-analysis/SKILL.md)
For protein interactions: [tooluniverse-protein-interactions](../tooluniverse-protein-interactions/SKILL.md)

gseapy documentation: https://gseapy.readthedocs.io/
PANTHER API: http://pantherdb.org/services/oai/pantherdb/
STRING API: https://string-db.org/cgi/help?sessionId=&subpage=api
Reactome Analysis: https://reactome.org/AnalysisService/
