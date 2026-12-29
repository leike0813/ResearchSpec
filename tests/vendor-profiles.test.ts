import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanup, parseEnvelope, runCli, tempProject } from "./helpers/cli.js";
import { runPluginProfiles } from "./helpers/plugin-profiles.js";

void test("every FinRobot extension profile runs through the graph engine", async () => {
  const cases = [
    {
      profile_id: "plugin-financial-company-fundamentals",
      execution_type: "mixed",
      brief: {
        scope: "Acme five-year fundamentals",
        source_ledger: [{ source: "10-K", period: "2024" }],
        business_model: "Global widget manufacturer",
        historical_metrics: { net_margin: 0.1 },
        scenarios: [{ name: "base", years: 3 }],
        forecast_tables: [{ year: 2027, revenue: 110 }],
        numeric_evidence: [{ metric: "revenue", reported: 100, normalized: 100, unit: "USD millions", source: "10-K" }],
        conclusions: "Traceable calculations with explicit assumptions.",
      },
    },
    {
      profile_id: "plugin-financial-competitive-position",
      execution_type: "llm",
      brief: {
        scope: "Acme versus three peers",
        source_ledger: [{ source: "10-K", period: "2024" }],
        peer_ledger: [{ peer: "Peer A", decision: "included" }],
        normalized_comparison: [{ metric: "gross_margin", values: { Acme: 0.4, "Peer A": 0.3 } }],
        moat_assessment: "Evidence-backed with disconfirming checks.",
        valuation_interpretation: "Premium is partially explained by margins.",
        conclusions: "Defensible comparison with stated limits.",
      },
    },
    {
      profile_id: "plugin-financial-corporate-risk",
      execution_type: "llm",
      brief: {
        scope: "Acme two-year risk assessment",
        source_ledger: [{ source: "10-K", period: "2024" }],
        risk_register: [{ risk_id: "customer-concentration", rank: 1 }],
        transmission_paths: [{ risk_id: "customer-concentration", path: "Revenue to cash flow" }],
        mitigants: [{ risk_id: "customer-concentration", control: "Contract diversification" }],
        residual_exposure: "Bounded qualitative assessment with evidence gaps.",
        monitoring_indicators: [{ indicator: "Top customer share", threshold: ">30%" }],
        conclusions: "Prioritized risks with invalidation conditions.",
      },
    },
    {
      profile_id: "plugin-financial-event-evidence",
      execution_type: "mixed",
      brief: {
        scope: "Acme events in Q3 2026",
        source_ledger: [{ source: "8-K", published_at: "2026-07-01T08:00:00Z" }],
        event_timeline: [{ event_id: "event-abc", event_date: "2026-07-01" }],
        duplicate_decisions: [{ event_id: "event-abc", decision: "retained" }],
        assessments: [{ event_id: "event-abc", probability: 0.6, impact: 0.4, confidence: 0.7, rationale: "Filed disclosure" }],
        ranking: [{ event_id: "event-abc", rank: 1 }],
        conclusions: "Ranked events with Agent-supplied scores.",
      },
    },
    {
      profile_id: "plugin-financial-relative-valuation",
      execution_type: "mixed",
      brief: {
        scope: "Acme valuation as of 2026-06-30",
        source_ledger: [{ source: "10-K", period: "2025" }],
        assumptions: { discount_rate: 0.1, terminal_growth: 0.02 },
        method_results: { dcf: { value_per_share: 42 } },
        sensitivity: [{ variable: "discount_rate", values: [{ value: 0.09, result: 45 }] }],
        fair_value_range: { low: 38, high: 47 },
        comparability_checks: { status: "conditional", reason: "Single-method result; no certified composite" },
        equity_bridge: { enterprise_value: 450, net_debt: 30, shares: 10, value_per_share: 42 },
        conclusions: "Explained range with counterevidence.",
      },
    },
    {
      profile_id: "plugin-financial-statement-analysis",
      execution_type: "mixed",
      brief: {
        scope: "Acme 2024 annual statements",
        source_ledger: [{ source: "10-K", period: "2024" }],
        normalized_statements: [{ period: "2024", revenue: 100 }],
        metrics: { net_margin: 0.1 },
        evidence_checks: { period_comparability: "annual, consolidated, USD", source_independence: "single filing; corroboration pending" },
        conclusions: "Traceable normalized results with unresolved assumptions noted.",
      },
    },
  ] as const;

  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    const installed = parseEnvelope<{ resolved_capability_ids: string[]; resolved_profile_ids: string[] }>(
      runCli(["plugin", "install", "banking-finance-and-investment", "--yes", "--json"], root),
    );
    assert.equal(installed.ok, true, JSON.stringify(installed.error));
    assert.deepEqual(installed.data?.resolved_capability_ids ?? [], [
      "plugin-financial-company-fundamentals",
      "plugin-financial-competitive-position",
      "plugin-financial-corporate-risk",
      "plugin-financial-event-evidence",
      "plugin-financial-relative-valuation",
      "plugin-financial-statement-analysis",
    ]);

    await runPluginProfiles(root, cases);
  } finally {
    await cleanup(root);
  }
});

void test("every HistAgent extension profile runs through the graph engine", async () => {
  const cases = [
    {
      profile_id: "plugin-historical-research",
      brief: {
        scope: "Acme Port records 1920-1924",
        source_ledger: [{ source_id: "src-1", locator: "catalog.xml" }],
        gate_trace: [{ action: "submit-source", status_token: "token-1" }],
        evidence_ledger: [{ evidence_id: "ev-1", record_type: "evidence" }],
        conflicts: [{ conflict_id: "cf-1", state: "resolved" }],
        limitations: [{ limitation_id: "lm-1", statement: "Partial run" }],
        synthesis: "Traceable synthesis citing registered evidence IDs.",
      },
    },
    {
      profile_id: "plugin-historical-source-analysis",
      brief: {
        scope: "Inspect and collate two witnesses of a ledger",
        source_ledger: [{ source_id: "src-1", path: "ledger.html", sha256: "a".repeat(64) }],
        layer_inventory: [{ layer_id: "ly-1", kind: "raw-observation-or-ocr" }],
        operation_receipts: [{ command: "inspect", artifact: "inspection.json" }],
        validation_results: [{ command: "validate", valid: true }],
        conclusions: "Layers remain distinct with explicit lineage and hashes.",
      },
    },
    {
      profile_id: "plugin-historical-source-identification",
      brief: {
        scope: "Identify the shelfmark of a catalog record",
        query_ledger: [{ query_id: "q-1", query: "port records" }],
        candidate_ledger: [{ candidate_id: "c-1", status: "verified" }],
        retrieval_ledger: [{ candidate_id: "c-1", status: "retrieved", sha256: "b".repeat(64) }],
        verification_decisions: [{ candidate_id: "c-1", decision: "verified", note: "Matched title page." }],
        conclusions: "Candidate status reflects observed evidence only.",
      },
    },
  ] as const;

  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    const installed = parseEnvelope<{ resolved_capability_ids: string[]; resolved_profile_ids: string[] }>(
      runCli(["plugin", "install", "historical-studies", "--yes", "--json"], root),
    );
    assert.equal(installed.ok, true, JSON.stringify(installed.error));
    assert.deepEqual(installed.data?.resolved_capability_ids ?? [], [
      "plugin-historical-research",
      "plugin-historical-source-analysis",
      "plugin-historical-source-identification",
    ]);

    await runPluginProfiles(root, cases);
  } finally {
    await cleanup(root);
  }
});

void test("every Materials extension profile runs through the graph engine", async () => {
  const cases = [
    {
      profile_id: "plugin-materials-apex-alloy-workflows",
      brief: {
        scope: "Elastic property workflow for a relaxed alloy",
        input_inventory: [{ path: "param_joint.json", role: "candidate parameters" }],
        validation_criteria: [{ criterion: "convergence", required: true }],
        authority_ledger: [{ action: "submit", confirmed: true }],
        task_results: [{ task_id: "JOB-1", state: "complete" }],
        convergence_checks: [{ task_id: "JOB-1", result: "converged" }],
        conclusions: "Evidence-backed property interpretation with limitations.",
      },
    },
    {
      profile_id: "plugin-materials-atomsk-cli",
      brief: {
        scope: "Create an oriented aluminum supercell in CFG format",
        operation_plan: [{ step: 1, mode: "create", explanation: "FCC Al orientation" }],
        command_ledger: [{ command: "atomsk --create fcc 4.02 Al orient 0-11 100 011 out.cfg" }],
        confirmation_ledger: [{ path: "out.cfg", decision: "new output" }],
        validation_evidence: [{ check: "atom_count", expected: 4, observed: 4 }],
        conclusions: "Only intended structural changes occurred.",
      },
    },
    {
      profile_id: "plugin-materials-deeptb-helper",
      brief: {
        scope: "E3 training evaluation with trajectory-grouped splits",
        dataset_ledger: [{ split: "train", frames: 100, provenance: "local" }],
        configuration_review: [{ version: "installed", schema: "version-matched" }],
        command_ledger: [{ command: "dptb train input.json -o OUTPUT_DIR", confirmed: true }],
        evaluation_metrics: [{ split: "test", metric: "rmse_e", value: 0.01 }],
        conclusions: "Held-out metrics separate from scientific interpretation.",
      },
    },
    {
      profile_id: "plugin-materials-dpgen-workflow",
      brief: {
        scope: "One DP-GEN concurrent-learning iteration",
        stage_ledger: [{ stage: "exploration", state: "complete" }],
        parameter_review: [{ path: "param.json", state: "reviewed" }],
        authority_ledger: [{ action: "run", confirmed: true }],
        convergence_evidence: [{ iteration: 1, converged: true }],
        conclusions: "Stage evidence and convergence traced.",
      },
    },
    {
      profile_id: "plugin-materials-gpumd-workflow",
      brief: {
        scope: "NEP molecular dynamics run and output review",
        run_ledger: [{ run_id: "run-1", model: "nep.txt" }],
        command_ledger: [{ command: "gpumd", confirmed: true }],
        output_inventory: [{ path: "thermo.out", present: true }],
        validation_results: [{ check: "energy_drift", result: "acceptable" }],
        conclusions: "Outputs validated under stated model assumptions.",
      },
    },
    {
      profile_id: "plugin-materials-phonopy-workflows",
      brief: {
        scope: "Finite-displacement phonon workflow",
        configuration_review: [{ file: "phonopy.conf", tags: "reviewed" }],
        force_ledger: [{ supercell: "SPOSCAR", forces: "FORCE_SETS", present: true }],
        run_ledger: [{ command: "phonopy", state: "complete" }],
        validation_results: [{ check: "force_handoff", result: "complete" }],
        conclusions: "Configuration and force provenance preserved.",
      },
    },
    {
      profile_id: "plugin-materials-unimol-ops",
      brief: {
        scope: "Local Uni-Mol inference mode",
        data_ledger: [{ source: "molecule.sdf", state: "present" }],
        mode_plan: [{ mode: "inference", checkpoint: "local" }],
        command_ledger: [{ command: "unimol inference ...", confirmed: true }],
        result_ledger: [{ output: "predictions.csv", state: "reviewed" }],
        conclusions: "Mode-specific outputs reviewed without claiming training validity.",
      },
    },
  ] as const;

  const root = await tempProject();
  try {
    const initialized = parseEnvelope(runCli(["init", root, "--tools", "codex", "--delivery", "skills", "--json"], root));
    assert.equal(initialized.ok, true, JSON.stringify(initialized.error));

    const installed = parseEnvelope<{ resolved_capability_ids: string[]; resolved_profile_ids: string[] }>(
      runCli(["plugin", "install", "computational-modeling-and-simulation", "--yes", "--json"], root),
    );
    assert.equal(installed.ok, true, JSON.stringify(installed.error));
    assert.equal(installed.data?.resolved_capability_ids.includes("plugin-materials-apex-alloy-workflows"), true);
    assert.equal(installed.data?.resolved_capability_ids.includes("plugin-materials-unimol-ops"), true);

    await runPluginProfiles(root, cases);
  } finally {
    await cleanup(root);
  }
});
