/** Advisory only. Bindings and workflow authority stay in the activation packet. */
export const FILE_GUIDANCE = {
  scope: "Before writing, identify the activity, protected inputs, allowed new files, authorized edits and known deliverables. Treat inputs as read-only unless explicitly authorized to edit them. No path or role grants overwrite permission.",
  priority: "Use safe project-relative paths outside researchspec/ within authorization and package constraints. Prefer the user's explicit destination, then confirmed conventions or delivery requirements, the active project, other verified locations for this purpose, then defaults on first write.",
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
  delivery: "Return actual project-relative paths. Deliver existing files in place when suitable. Verify required results and label partial delivery. Reject symlink paths. Reorganizing or cleaning up user files requires separate authorization.",
} as const;
