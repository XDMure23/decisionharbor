# Local connectors

The local workspace is a single-operator alpha. Keep its listener on `127.0.0.1`. The default demo runs without these settings.

1. Copy `.env.example` to `.env.local`. Set `DECISIONHARBOR_MODE=local` and set an operator password of at least 16 characters.
2. Create a test Slack bot with read access to a selected channel and a ClickUp credential with access to a test list. Put their values in `DECISIONHARBOR_SOURCE_SLACK` and `DECISIONHARBOR_SOURCE_CLICKUP`.
3. Set `DECISIONHARBOR_SOURCES_JSON`. Replace the fictional IDs below. Each entry belongs to one project.

```json
[
  { "provider": "slack", "id": "C000DEMO", "scope": "#network-test", "project": "Network migration", "credentialEnv": "DECISIONHARBOR_SOURCE_SLACK" },
  { "provider": "clickup", "id": "123456", "scope": "Test list", "project": "Network migration", "credentialEnv": "DECISIONHARBOR_SOURCE_CLICKUP" }
]
```

Use one line for the environment variable in `.env.local`. Run `npm run dev`. Open [the local workspace](http://127.0.0.1:3000/workspace), then sign in as `operator` using the configured password.

Look for records under **Projetos**. To turn them into evidence, create `.local/cases.json` based on [cases.example.json](cases.example.json). Give each case a project and replace the sample identifiers with the identifiers shown by the app. Mark each reference as `record`, `proposal`, or `approval`. Set `DECISIONHARBOR_CASES_FILE=.local/cases.json` and restart.

| Provider | Source ID | Records |
|---|---|---|
| `slack` | Public or private channel ID | Recent channel messages, up to 15 per request. Access depends on the token and channel. |
| `clickup` | List ID | Tasks, owners, and due dates from the first page. |
| `gmail` | Label ID | Recent subjects and snippets for messages that currently have the selected label. |
| `outlook` | Mail folder ID | Recent subjects and previews in the selected folder. |
| `drive` | Folder ID | Recent file names, descriptions, and links. |
| `github` | Owner and repository | Recent issues and pull requests. |

Use credentials appropriate to each provider and renew them outside the app. The alpha does not perform historical backfills. References age out when their records leave the recent window or become inaccessible. When evidence is incomplete, the UI hides the operator's case summary and leaves the decision pending.

Official references include [Slack history](https://docs.slack.dev/reference/methods/conversations.history/) and [ClickUp authentication](https://developer.clickup.com/docs/authentication).
