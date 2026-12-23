# Verification report — WhereIs51 2.0

**Result: 30 automated tests passed, 0 failed.**

Run date: October 25, 2026 (America/New_York). Tests execute using Node's built-in test runner. Full TAP evidence is in TEST-RESULTS.tap. Reproduce with `npm test`.

## Scope

These are 30 automated reliability cases, not 30 physical network environments. They cover HTTP authentication and malformed requests, concurrent/idempotent trip operations, simulated GPS ordering/latency/dropout, route-matching/ETA safeguards, client timeout recovery, and stale/offline display policy. Clock advancement and crafted coordinates simulate failures; actual carrier outages and physical bus journeys were not tested.

| # | Case | Result |
|---|---|---|
| 01 | Login issues an HttpOnly session; trip APIs reject anonymous callers | PASS |
| 02 | Incorrect access codes are rate limited and recover after cooldown | PASS |
| 03 | Cross-origin trip mutation is denied | PASS |
| 04 | Malformed JSON returns a controlled error and the server stays healthy | PASS |
| 05 | Oversized request payload is rejected | PASS |
| 06 | Unknown stop cannot produce fabricated arrivals | PASS |
| 07 | Expired session cannot keep writing locations | PASS |
| 08 | Leading-zero bus identifiers survive start/state serialization | PASS |
| 09 | Invalid bus number and invalid direction are rejected | PASS |
| 10 | Simultaneous claims for the same bus produce exactly one active trip | PASS |
| 11 | Retrying a start after a lost response returns the same trip | PASS |
| 12 | Two drivers retain independent buses and directions | PASS |
| 13 | A driver cannot end another driver’s trip | PASS |
| 14 | Retrying End is safe and does not resurrect a bus | PASS |
| 15 | Delayed updates from an ended trip cannot overwrite a new trip | PASS |
| 16 | Valid real GPS on route produces an approximate ETA ahead | PASS |
| 17 | Out-of-order GPS update does not move the bus backward | PASS |
| 18 | Duplicate GPS timestamp cannot refresh stale data | PASS |
| 19 | Buffered GPS older than 60 seconds is rejected | PASS |
| 20 | Future phone-clock readings are rejected | PASS |
| 21 | Poor-accuracy fix does not replace a usable location | PASS |
| 22 | Invalid or nonnumeric coordinates are rejected | PASS |
| 23 | Impossible rapid GPS jump is rejected without corrupting state | PASS |
| 24 | Driver outage hides ETA; reconnection recovers the same trip | PASS |
| 25 | Off-route GPS has no ETA even if a stop is nearby in straight-line distance | PASS |
| 26 | Passed stops, terminal stops, and missing directional stops have no ETA | PASS |
| 27 | Reverse movement suppresses ETA until forward movement resumes | PASS |
| 28 | Tunnel delay applies only to the remaining crossing; demo never mutates real trips | PASS |
| 29 | Client aborts slow requests and accepts the subsequent retry | PASS |
| 30 | Offline or expired board snapshots cannot be treated as fresh arrivals | PASS |

## Browser verification

Passed headless Chromium checks at desktop 1440×1000 and mobile 390×844:

- Commuter loads route stops and defaults to no synthetic buses.
- Demo toggle shows labeled bus estimates; turning it off removes them.
- Spanish toggle changes visible text.
- Driver logs in, starts bus 0042, and sends a browser geolocation reading using **mock coordinates** along the route.
- The real-GPS source appears with a route-derived estimate at a stop ahead.
- Reload restores the driver's own trip and requires explicit Resume GPS.
- End trip removes the real bus from commuter data.
- Lost-signal demo suppresses the affected bus's ETA.
- Offline commuter state hides all arrival estimates; reconnect restores current data.
- Tile failure shows a clear fallback while local route geometry remains available.
- No uncaught browser JavaScript errors or horizontal mobile overflow in this flow.

Desktop, driver-mobile, and commuter-mobile screenshots were visually inspected. A cramped mobile demo selector was corrected. Street tiles were unavailable in this execution environment; successful street-tile loading on the user's network remains to be verified. GPS testing here uses browser permission/geolocation mocks, not an actual phone sensor.

## Remaining field checks

See MANUAL-CHECKLIST.md. Validate real foreground GPS updates, device permission behavior, mobile-data loss/restoration, exact operator stops, and estimated versus actual arrival times. This report does not establish user adoption, a percentage reduction in uncertainty, sub-second latency, or production readiness.
