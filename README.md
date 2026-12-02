# DecisionHarbor

An open-source workspace for tracking decisions, conflicting evidence, and next steps across conversations, tasks, and email.

> **Community alpha** · The built-in demo uses fictional records. Local connectors read selected sources on demand. The interface is currently in Brazilian Portuguese.

![DecisionHarbor dashboard with a decision and three evidence cards](docs/demo.png)

## Try the demo

Requires Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The demo needs no accounts, database, or model credentials. Select **Ver 3 fontes** on the network migration decision to see the difference between a recorded deadline, an approval, and a newer proposal.

With Docker, use `docker compose up --build` and open the same address.

## Connect a local workspace

1. Create a test Slack channel and ClickUp list you are authorized to read.
2. Copy `.env.example` to `.env.local` and follow [Local connectors](docs/local-connectors.md).
3. Open **Projetos** to see the records. Use the identifiers shown there to link evidence in a local cases file.

The local workspace is intended for one operator on loopback. It prompts for a local password. It fetches selected records in read-only mode and keeps the fetched records in request memory.

## What you can use

| Area | What it does |
|---|---|
| Today | Find decisions that need attention, filter by owner or due date, and open the source panel. |
| Projects | View recent records and project decisions together. Configured references distinguish a record, a proposal, and an approval. |
| Ask | Look up evidence by terms and project. Results come from the records already available to the workspace. |
| Connections | Check the scope and last successful read for Slack, ClickUp, Gmail, Outlook, Drive, and GitHub. |

The alpha can prepare editable draft text to copy. New providers, delegated account setup, background synchronization, and permission-aware collaboration are areas for future work.

## Contribute

Start with the [contribution guide](CONTRIBUTING.md), the [connector reference](docs/local-connectors.md), or the [roadmap](docs/roadmap.md). Please use synthetic data in examples and bug reports.

This project is available under the [MIT License](LICENSE).
