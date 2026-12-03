# Initial audit and implementation checklist

The input is a source snapshot without Git metadata. It includes dependencies, stale build output, a private environment file, a runtime work area, a public PDF and a prior copyright review archive. The original environment and archive are outside the test and distribution scope.

## Findings

| Priority | Original finding                                                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Critical | Chat submitted private transcripts and account identifiers to an administrator-facing log, including unauthenticated use.                                                                                      |
| Critical | The dashboard asked an LLM to produce unvalidated anxiety and burnout percentages and forwarded optional journal notes. Browser storage was shared across account sessions.                                    |
| Critical | Supabase types existed without migrations or reproducible authorization policies. There was no evidence of ownership or deployment authority.                                                                  |
| High     | AI chat had no authorization, quota, request timeout, reliable stream error handling or separate safety gate. The system prompt presented Aura as a therapist and listed numbers with unverified availability. |
| High     | The face route loaded executable code and model weights from a CDN. Model and dataset rights require separate review.                                                                                          |
| High     | Community cards, member counts, article controls and landing metrics did not represent backed workflows.                                                                                                       |
| High     | No production HTTP launcher, release tests, CI, readiness gate or owner-controlled retention procedures were included.                                                                                         |
| Medium   | Browser speech and camera lifecycles had stale state and incomplete cleanup. Reminder settings and local storage were not account scoped.                                                                      |
| Medium   | Landing metadata and UI promised unverified capabilities. The interface included third-party fonts and a public PDF of unverified provenance.                                                                  |

## Implementation checklist

- [x] Remove silent transcript collection and clinical forecasts.
- [x] Provide reproducible migrations, role separation and tested policies.
- [x] Implement consent, AI request safety, quota, streaming and history.
- [x] Implement check-ins, wellness trends, account controls and reminders.
- [x] Repair public content, accessibility, contact and media flows.
- [x] Record source and asset provenance, produce notices and document rights and operating gates.
- [ ] Verify commercial rights, clear optional expression weights and approve operator policies.
- [x] Run local, fresh archive, production and browser verification and record results.
- [ ] Verify live Auth and AI gateways, community operations and physical devices. See the release readiness report.
