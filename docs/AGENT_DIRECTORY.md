# MAYRA AI — Agent Directory

Source of truth:
- Catalog: `src/agents/catalog.ts` (18 built-in agents — all preserved)
- Router & DAG executor: `src/agents/orchestrator.ts`

## Routing Behavior

- `routeCommandWithLeader()` selects a single primary specialist agent for simple single-intent commands.
- `secondaryAgents` are only attached when the prompt contains multi-intent connectors (`and`, `then`, `after that`, `also`, `aur`, `phir`, `fir`, `baad mein`, `;`, `,`, or newlines).
- `decomposeGoalIntoDag()` only inserts the `task_security_audit` LLM node when there are 2 or more worker nodes involving elevated (Tier 2) permissions. Deterministic safety checks (`securityPreFlightCheck()`) always run for every node.

## Built-In Agents (18)

| # | ID | Codename | Name | Permission Tier |
|---|---|---|---|---|
| 1 | `orchestrator` | MAYRA | MAYRA — Leader & Command Router | 0 |
| 2 | `greeting` | HANA | HANA — Greetings & Companion Agent | 0 |
| 3 | `browser` | ARIA | ARIA — Browser Automation Agent | 2 |
| 4 | `file_manager` | VAULT | VAULT — File Manager & Cleanup Agent | 2 |
| 5 | `security` | SENTINEL | SENTINEL — Cybersecurity & Kali Agent | 0 |
| 6 | `japanese` | SAKURA | SAKURA — Japanese Sensei Agent | 0 |
| 7 | `pc_control` | TITAN | TITAN — Desktop & Power Control Agent | 2 |
| 8 | `voice_assistant` | ECHO | ECHO — Voice & Speech Agent | 0 |
| 9 | `coding` | CODEFORGE | CODEFORGE — Coding & Debugging Agent | 1 |
| 10 | `research` | NOVA | NOVA — Research & Analysis Agent | 0 |
| 11 | `project_manager` | ATLAS | ATLAS — Project Manager Agent | 0 |
| 12 | `gmail` | HERMES | HERMES — Gmail & Messaging Agent | 2 |
| 13 | `reminder` | CHRONOS | CHRONOS — Reminder & Routine Agent | 1 |
| 14 | `memory` | MNEMO | MNEMO — Memory Curator Agent | 1 |
| 15 | `notification` | PULSE | PULSE — Notification Agent | 1 |
| 16 | `diagnostics` | AEGIS | AEGIS — System Diagnostics & Self-Healing Agent | 1 |
| 17 | `uiux` | PRISM | PRISM — UI/UX & Accessibility Agent | 1 |
| 18 | `qa_testing` | VERIFIER | VERIFIER — Testing & QA Agent | 0 |
