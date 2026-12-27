import { parseArgs } from "node:util";

import { REVISION_STEPS } from "../manuscript-guidance.js";
import { shareReviewEditions, publishReviewSnapshot, resumeReviewSession, reviewDiscussionCommand, revokeReviewSession, startReviewSession, waitForReviewSubmission } from "./session.js";

async function main() {
  const { values } = parseArgs({ options: {
    "project-root": { type: "string" }, workspace: { type: "string" }, asset: { type: "string" }, wait: { type: "boolean" },
    "draft-sync": { type: "string" }, scope: { type: "string" }, discussion: { type: "string" }, address: { type: "string" }, session: { type: "string" },
    "share-edition": { type: "string", multiple: true }, "hide-history": { type: "boolean" },
    resume: { type: "boolean" }, publish: { type: "boolean" }, revoke: { type: "boolean" }, help: { type: "boolean" },
    "wait-once": { type: "boolean" }, after: { type: "string" }, "timeout-ms": { type: "string" },
    revision: { type: "string" }, report: { type: "string" }, destination: { type: "string" },
    "wait-discussion": { type: "boolean" }, reply: { type: "string" }, "end-discussion": { type: "boolean" },
  } });
  if (values.help) return console.log(JSON.stringify({
    root: "--project-root ROOT",
    start: "--workspace WORKSPACE_JSON --asset HTML --scope local|lan [--address PRIVATE_IPV4] [--discussion on|off] [--draft-sync on|off] [--wait]",
    drafts: "Generic only, off by default. Require separate consent: anyone with the link can read and change unsent drafts over unencrypted HTTP. Private host copy survives pause until replaced or revoked. Back up before publication or revocation.",
    access: "New generic LAN grants only: discussion defaults to off. HTTP is unencrypted. Anyone with access to the link can read later drafts and submit feedback. With discussion on they can also read replies, ask questions, request a host-confirmed edit and spend model quota. Revoke before changing access.",
    history: "--session ID --share-edition OLD_UUID --share-edition CURRENT_UUID (repeat for each approved full text, replaces scope until publication) | --hide-history. All link holders can retain copies.",
    resume: "--session ID --resume [--wait]",
    publish: "--session ID --publish --workspace WORKSPACE_JSON --asset HTML",
    wait: "--session ID --wait-once [--after CURSOR] [--timeout-ms 600000]",
    discussion: "--session ID --wait-discussion [--after CURSOR] | --reply QUESTION_ID (UTF-8 stdin) | --end-discussion",
    revision_steps: REVISION_STEPS,
    revision: "--session ID --revision HOST_ID [--report rejected|blocked|executing|verified] [--destination PROJECT_RELATIVE_FILE (executing only)]. Publish separately with --publish --revision HOST_ID and new session_args.",
    revoke: "--session ID --revoke",
    cursor: "Start at 0. Keep the last processed review_saved cursor across restarts. A timeout does not advance it.",
  }));
  const root = values["project-root"];
  if (!root) throw new Error("Required: --project-root ROOT");
  const draftSync = values["draft-sync"];
  if (draftSync !== undefined && draftSync !== "on" && draftSync !== "off") throw new Error("Expected --draft-sync on|off.");
  const revision = values.revision !== undefined && !values.publish;
  if ((!revision && (values.report !== undefined || values.destination !== undefined)) ||
      (values.report === "executing") !== (values.destination !== undefined)) throw new Error("Use --revision ID and supply --destination only with --report executing.");
  const actions = [revision, values["share-edition"], values["hide-history"], values.resume, values.publish, values.revoke, values["wait-once"], values["wait-discussion"], values.reply !== undefined, values["end-discussion"]].filter(Boolean);
  const id = values.session;
  if ((!values["wait-once"] && !values["wait-discussion"] && values.after !== undefined) || (!values["wait-once"] && values["timeout-ms"] !== undefined)) {
    throw new Error("--after requires a one-shot wait. --timeout-ms requires --wait-once.");
  }
  if (values.wait && id && !values.resume) throw new Error("--wait requires a listener.");
  if (actions.length !== (id ? 1 : 0) || (id && (draftSync !== undefined || values.scope !== undefined || values.address !== undefined || values.discussion !== undefined))) {
    throw new Error("Use --session ID with exactly one session action. Network selection is only for a new grant.");
  }
  if (id && (values["share-edition"] || values["hide-history"])) {
    const editions = await shareReviewEditions(root, id, values["share-edition"] ?? []);
    return console.log(JSON.stringify({ event: "review_sharing", session_id: id, editions }));
  }
  if (id && revision) {
    const event = await reviewDiscussionCommand(root, id, { action: "revision_status", id: values.revision,
      report: values.report, destination: values.destination });
    return console.log(JSON.stringify({ session_id: id, ...event }));
  }
  if (id && (values["wait-discussion"] || values.reply !== undefined || values["end-discussion"])) {
    let answer = "";
    if (values.reply !== undefined) {
      for await (const chunk of process.stdin.setEncoding("utf8")) {
        answer += String(chunk);
        if (answer.length > 16000) throw new Error("Discussion answer is too long.");
      }
    }
    const action = values["wait-discussion"] ? { action: "wait", after: Number(values.after ?? 0) }
      : values.reply !== undefined ? { action: "reply", id: values.reply, answer } : { action: "end" };
    const event = await reviewDiscussionCommand(root, id, action);
    return console.log(JSON.stringify({ session_id: id, ...event }));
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
    const next = await publishReviewSnapshot(root, id, source(), values.revision);
    return console.log(JSON.stringify({ event: "review_published", session_id: id, ...next }));
  }
  if (id && values["wait-once"]) {
    const receipt = await waitForReviewSubmission(root, id, Number(values.after ?? 0), Number(values["timeout-ms"] ?? 600000));
    return console.log(JSON.stringify({ event: "review_saved", session_id: id, ...receipt }));
  }
  if (values.discussion !== undefined && values.discussion !== "on" && values.discussion !== "off") throw new Error("Expected --discussion on|off.");
  if (!id && values.scope !== "local" && values.scope !== "lan") throw new Error("Choose --scope local|lan [--address PRIVATE_IPV4] for this task.");
  const session = id ? await resumeReviewSession(root, id)
    : await startReviewSession({ projectRoot: root, ...source(), scope: values.scope === "lan" ? "lan" : "local", address: values.address, draftSync, discussion: values.discussion });
  console.log(JSON.stringify({ event: "review_ready", session_id: session.sessionId, cursor: session.cursor,
    url: session.url, result_path: session.resultPath, history_dir: session.historyDir, discussion: session.discussion, draft_sync: session.draftSync }));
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
