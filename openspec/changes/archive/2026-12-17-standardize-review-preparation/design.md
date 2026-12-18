# Design

## Context

The session tool requires a retained snapshot. A host running the CLI from outside the package cannot rely on importing the library from its current directory.

## Goals / Non-Goals

Provide a direct path from source files to a session-ready snapshot. Keep the two result protocols, existing APIs and coordinator consent rules. No new public command, network access during preparation, automated translation, workflow mutation or change to prompt frequency.

## Decisions

- A packaged Node entry point accepts a project root, entry file, optional title, format and repeatable supporting sources. Expose absolute tool paths and argument examples with the review instruction. Keep the receiver separate so a preparation cannot start listening.
- Infer known extensions and reject unknown ones unless the format is explicit. Project-relative inputs and fresh output directories use the existing path boundary. Emit a bounded diagnostic summary and an optional block inventory for alignment. Pass explicit groups, typed candidate material and plans through existing projectors.
- A task context selects the independent workbench. Resolve the packaged Python projector and HTML by stage. Keep the existing read-only checks, capture and double-read validation. Supply the selected task as root.

## Risks / Trade-offs

Explicit inclusion prevents accidentally sharing unrelated files but omitted references can degrade rendering. Expose these cases before launch. The coordinator must verify bilingual rows and candidate correspondence. External converters and task runtimes remain host prerequisites.
