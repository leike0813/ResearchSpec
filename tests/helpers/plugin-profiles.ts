import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { stringify } from "yaml";

import {
  handleGraphAdvance,
  handleGraphInstructions,
  handleGraphStart,
} from "../../src/cli/handlers/graph.js";
import type { CommandContext } from "../../src/cli/types.js";

interface PluginProfileCase {
  profile_id: string;
  brief: unknown;
  execution_type?: "mixed" | "llm";
}

function context(command: string, cwd: string): CommandContext {
  return {
    command,
    cwd,
    json: true,
    dryRun: false,
    force: false,
    yes: true,
    quiet: false,
    interactive: false,
  };
}

export async function runPluginProfiles(
  root: string,
  cases: readonly PluginProfileCase[],
): Promise<void> {
  for (const entry of cases) {
    const startInput = path.join(root, `start-${entry.profile_id}.yaml`);
    const advanceInput = path.join(root, `advance-${entry.profile_id}.yaml`);
    const briefRelative = `brief-${entry.profile_id}.json`;
    const briefPath = path.join(root, briefRelative);
    await writeFile(path.join(root, `task-${entry.profile_id}.md`), "# Research task\n", "utf8");
    await writeFile(startInput, stringify({
      schema_version: "2",
      confirmed_at: "2026-08-17T00:00:00+08:00",
      entry_id: "main",
      entry_node_id: "research",
      prerequisites: [],
      handoff_inputs: [{ role: "task_request", type: "markdown", path: `task-${entry.profile_id}.md`, purpose: entry.profile_id }],
      planned_outputs: [{ role: "research_brief", type: "json", path: briefRelative, purpose: `${entry.profile_id} brief` }],
      formal_gates: [],
      cost: { effort: "low", interaction: "single_pass" },
    }), "utf8");

    const started = await handleGraphStart(
      { input: startInput, selector: entry.profile_id, confirmedBy: "researcher" },
      context("start", root),
    );
    assert.equal(started.ok, true, `${entry.profile_id}: ${JSON.stringify(started.error)}`);
    const runId = (started.data as { run_id?: string } | undefined)?.run_id ?? "";
    assert.match(runId, /^run-[a-f0-9]+$/);

    const instructions = await handleGraphInstructions(
      `node:${runId}/research`,
      context("instructions", root),
    );
    assert.equal(instructions.ok, true, `${entry.profile_id}: ${JSON.stringify(instructions.error)}`);
    assert.equal(
      (instructions.data as { capability?: { capability_id?: string } } | undefined)?.capability?.capability_id,
      entry.profile_id,
    );

    await writeFile(advanceInput, stringify({ outputs: [{ role: "research_brief", path: briefRelative }] }), "utf8");
    if (entry.execution_type !== "llm") {
      await writeFile(briefPath, JSON.stringify({ scope: "incomplete" }), "utf8");
      await assert.rejects(
        handleGraphAdvance(`node:${runId}/research`, { input: advanceInput }, context("advance", root)),
        { code: "node_validators_failed" },
        `${entry.profile_id} invalid advance unexpectedly succeeded`,
      );
    }

    await writeFile(briefPath, JSON.stringify(entry.brief), "utf8");
    const advanced = await handleGraphAdvance(
      `node:${runId}/research`,
      { input: advanceInput },
      context("advance", root),
    );
    assert.equal(advanced.ok, true, `${entry.profile_id}: ${JSON.stringify(advanced.error)}`);
    assert.equal((advanced.data as { node?: { state?: string } } | undefined)?.node?.state, "complete");
  }
}
