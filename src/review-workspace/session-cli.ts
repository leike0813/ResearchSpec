import { parseArgs } from "node:util";

import { publishReviewSnapshot, resumeReviewSession, revokeReviewSession, startReviewSession, waitForReviewSubmission } from "./session.js";

async function main() {
  const { values } = parseArgs({ options: {
    "project-root": { type: "string" }, workspace: { type: "string" }, asset: { type: "string" }, wait: { type: "boolean" },
    scope: { type: "string" }, address: { type: "string" }, session: { type: "string" },
    resume: { type: "boolean" }, publish: { type: "boolean" }, revoke: { type: "boolean" }, help: { type: "boolean" },
    "wait-once": { type: "boolean" }, after: { type: "string" }, "timeout-ms": { type: "string" },
  } });
  if (values.help) return console.log(JSON.stringify({
    root: "--project-root ROOT",
    start: "--workspace WORKSPACE_JSON --asset HTML --scope local|lan [--address PRIVATE_IPV4] [--wait]",
    resume: "--session ID --resume [--wait]",
    publish: "--session ID --publish --workspace WORKSPACE_JSON --asset HTML",
    wait: "--session ID --wait-once [--after CURSOR] [--timeout-ms 600000]",
    revoke: "--session ID --revoke",
    cursor: "Start at 0. Keep the last processed review_saved cursor across restarts. A timeout does not advance it.",
  }));
  const root = values["project-root"];
  if (!root) throw new Error("Required: --project-root ROOT");
  const actions = [values.resume, values.publish, values.revoke, values["wait-once"]].filter(Boolean);
  const id = values.session;
  if (!values["wait-once"] && (values.after !== undefined || values["timeout-ms"] !== undefined)) {
    throw new Error("--after and --timeout-ms require --wait-once.");
  }
  if (values.wait && id && !values.resume) throw new Error("--wait requires a listener.");
  if (actions.length !== (id ? 1 : 0) || (id && (values.scope || values.address))) {
    throw new Error("Use --session ID with exactly one of --resume, --publish, --revoke, --wait-once. Network selection is only for a new grant.");
  }
  const source = () => {
    if (!values.workspace || !values.asset) throw new Error("Required: --workspace WORKSPACE_JSON --asset HTML");
    return { workspacePath: values.workspace, assetPath: values.asset };
  };
  if (id && values.revoke) {
    await revokeReviewSession(root, id);
    return console.log(JSON.stringify({ event: "review_revoked", session_id: id }));
  }
  if (id && values.publish) {
    const next = await publishReviewSnapshot(root, id, source());
    return console.log(JSON.stringify({ event: "review_published", session_id: id, ...next }));
  }
  if (id && values["wait-once"]) {
    const receipt = await waitForReviewSubmission(root, id, Number(values.after ?? 0), Number(values["timeout-ms"] ?? 600000));
    return console.log(JSON.stringify({ event: "review_saved", session_id: id, ...receipt }));
  }
  if (!id && values.scope !== "local" && values.scope !== "lan") throw new Error("Choose --scope local|lan [--address PRIVATE_IPV4] for this task.");
  const session = id ? await resumeReviewSession(root, id)
    : await startReviewSession({ projectRoot: root, ...source(), scope: values.scope === "lan" ? "lan" : "local", address: values.address });
  console.log(JSON.stringify({ event: "review_ready", session_id: session.sessionId, cursor: session.cursor,
    url: session.url, result_path: session.resultPath, history_dir: session.historyDir }));
  const controller = new AbortController();
  const stop = () => { controller.abort(); void session.close(); };
  process.once("SIGINT", stop); process.once("SIGTERM", stop);
  if (values.wait) {
    let after: string | undefined;
    while (!controller.signal.aborted) {
      try {
        const receipt = await session.waitForResult({ after, signal: controller.signal });
        after = receipt.submission_id;
        process.stdout.write(JSON.stringify({ event: "review_saved", ...receipt }) + "\n");
      } catch (error) {
        if (controller.signal.aborted || session.closed) break;
        process.stderr.write(JSON.stringify({ event: "review_wait_ended", error: error instanceof Error ? error.message : String(error) }) + "\n");
      }
    }
  }
}

try { await main(); } catch (error) {
  process.stderr.write(JSON.stringify({ event: "review_error", error: error instanceof Error ? error.message : String(error) }) + "\n");
  process.exitCode = 1;
}
