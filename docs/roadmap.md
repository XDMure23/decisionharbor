# Community roadmap

## Alpha

The release includes a synthetic demo, a responsive decision workspace, a local Slack and ClickUp flow, and additional read adapters. A decision can link dated proposals, approvals, and task records. The repository includes a test suite and a build workflow.

## Contributions that would help next

1. **Account setup and renewal.** Add OAuth flows and server-side credential rotation for local and self-hosted installations.
2. **Background refresh.** Support cursor-based synchronization, retries, permissions changes, and deletion for each source.
3. **Evaluation fixtures.** Expand synthetic cases for ambiguous approvals, revoked access, stale references, and contradictory due dates.
4. **More channels and deliberate actions.** Add opt-in Telegram and WhatsApp Business support, plus a review workflow for actions users explicitly choose to publish.
5. **Team workspaces.** Add member identity, authorization by source, and audit history before expanding beyond a single operator.
