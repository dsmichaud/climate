# Station Climate development

Read [HANDOFF.md](HANDOFF.md) before planning or editing. Check the actual branch head, relevant changes in dsmichaud/climate-data and workflow results before resuming work. Follow the user's latest decisions where they supersede the handoff.

## Required for every development session

- Record new priorities, changes in scope and major decisions with their rationale as they arise. Track unresolved questions separately.
- Update HANDOFF.md in the same commit as each independently useful change. For longer investigations, checkpoint findings before the next expensive step, before switching tasks and when blocked. Use the authorized working branch. Never publish unfinished code just to save progress.
- Record what changed, evidence, tests and failures, remaining work, and the next concrete action. Distinguish local experiments, committed changes, successful workflows and verified live behavior. For cross-repository changes link the relevant commits or runs. Never assume uncommitted files survived.
- Maintain one current summary. Replace superseded details and consolidate completed work. Preserve the reasoning behind active decisions. Git history holds older versions. Keep credentials, private chat transcripts and personal details out of this public record.
- Keep routine handoff updates out of chat. In long sessions give one brief warning before starting another substantial phase if context loss seems likely. If no usage meter is available, use growing conversation length and repeated large outputs as signals. Do not claim a precise threshold. Save progress early even if no warning is possible.
- Before finishing, verify the saved handoff matches the code and report any unsaved work. For application changes run the relevant regression tests described in README.md.
