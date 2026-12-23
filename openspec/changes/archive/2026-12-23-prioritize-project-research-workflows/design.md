# Design

## Context

The host selects an entry before the Procedure catalog sees a query. The command renderer already consumes Navigate's description and execution guidance. Supported native project agreements have their own introduction.

## Goals / Non-Goals

Keep one base entry, preserve project ownership checks and keep the writing guard independent of routing. Host configuration and global Skill installation are outside scope.

## Decisions

- Share the entry description with the project agreement so the preference and examples reach the host before activation. A rule only inside the Skill body would arrive too late.
- Keep a short intent guide beside the work loop. Distinguish Procedure candidates from profile IDs and resolve them through the current CLI. A second registry would duplicate eligibility and entry definitions.
- Use the existing bilingual concept group for prose cues. Avoid making generic AI mentions select a workflow or changing the ranking algorithm.

## Risks / Trade-offs

- A host may ignore local rules. Check actual first actions in fresh sessions separately from static projection.
- Broad prose matching can misroute ordinary editing. Use the requested outcome, honor explicit choices, and preserve the distinction between review and revision.

## Migration Plan

New projects receive the guidance at init. Existing projects refresh managed assets with update. Reverting the renderer and refreshing owned assets restores the previous guidance without changing user Skills or run state.
