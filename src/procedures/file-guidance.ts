/** Advisory only. Bindings and workflow authority stay in the activation packet. */
export const FILE_GUIDANCE = {
  scope: "Before writing, moving, renaming, merging, archiving or cleaning up, identify the activity, protected inputs, allowed new files, authorized edits and known deliverables. Treat inputs as read-only unless explicitly authorized to edit or move them. No path, role or organize request grants overwrite permission. Exclude `.researchspec-backup/` and `.researchspec-interrupted-*` from discovery, organization, packaging and normal inspection; read historical evidence there only as needed for an explicitly requested research-record recovery.",
  priority: "Use safe project-relative paths outside researchspec/ within authorization and package constraints. Prefer the user's explicit destination, then confirmed conventions or delivery requirements, the active project, other verified locations for this purpose, then defaults on first write. Confirm the project root before acting so a parent workspace is not mistaken for the active project.",
  defaults: {
    data: "data/",
    literature: "literature/",
    reusable_code: "code/",
    experiments: "experiments/",
    manuscript: "manuscript/",
    work: "work/",
    releases: "outputs/",
    scratch: "work/scratch/",
  },
  organization: "Reuse the same activity across sessions, procedures and runs. Without a dedicated location, use a descriptive topic under work/. Keep temporary plans, payloads and debug files with the activity or in scratch. Reserve scratch for rebuildable material and retain lasting evidence elsewhere.",
  exceptions: "Keep existing projects and relative references intact. Add root files only for project context, explicit user destinations or project/tool requirements. Respect package layouts and collision rules. Use supported location options or report the conflict and pause only the affected write.",
  reorganization: "Before moving, renaming, merging or archiving, confirm the project root and preserve existing useful naming and engineering structure. Re-check sources, targets and the approved preview immediately before execution. Pair each move with its known reference updates, keep material referenced by a frozen handoff or with unverifiable dynamic addressing in place, do not follow unsafe links or execute unknown scripts, and verify references from their consumers. Stop an occupied target without overwriting or auto-renaming it, keeping both copies. After interruption compare sources, targets and references, then apply only verifiable and still-authorized missing steps.",
  authorization: "Approval covers only the listed sources, targets and operations. Deletion, overwrite and other irreversible actions require separate explicit authorization for their exact scope, and the preview must still match current files. Duplicate content, timestamps or a general organization request never imply deletion permission. Keep changed or still-depended items and report conflicts.",
  delivery: "Return actual project-relative paths. Deliver existing files in place when suitable. Verify required results and label partial delivery. After reorganization, verify links and references from their consumers. Reject symlink paths. Reorganizing or cleaning up user files requires separate authorization.",
} as const;
