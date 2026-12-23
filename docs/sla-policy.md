# SLA policy

Resolution targets by priority (configurable in `src/config.js`):

| Priority | Resolution target | Typical example |
| --- | --- | --- |
| Critical | 4 hours | Whole team offline, VPN down for remote staff |
| High | 8 hours | One person cannot work (dead laptop, no network) |
| Medium | 24 hours | Degraded but workable (printer faults, app crashes) |
| Low | 72 hours | Requests and access changes with no urgency |

## States

- **on_track** — open ticket with more than 25% of its SLA window remaining.
- **at_risk** — open ticket that has used at least 75% of its window (`slaAtRiskRatio`).
- **breached** — open ticket past its due time, or resolved after the due time.
- **met** — resolved on or before the due time.

## Rules worth knowing

- The due time is stamped at creation from the priority. If staff change the priority later, the due time is recalculated from the original creation time and the change is written to the audit log.
- Category defaults set the starting priority (for example Network and Account & Access default to high) unless the requester chooses one explicitly.
- The first public staff reply stamps `firstResponseAt`, ready for a first-response SLA in a future version.
- Reopening a resolved or closed ticket clears `resolvedAt`/`closedAt` so SLA state is judged against the new open period.
