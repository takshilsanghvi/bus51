# Physical-phone and operator checks — pending

Automated tests do not substitute for these checks. Mark a result only after performing it on the updated build.

| Check | Expected behavior | Actual result |
|---|---|---|
| Start on an iPhone over HTTPS/mobile data | Permission prompt, own bus appears | Not yet run |
| Deny location permission | Clear error; no trip started | Not yet run |
| Fresh fixes while stationary and page visible | Reading timestamps progress where phone supplies fixes | Not yet run |
| Walk or ride along the mapped route | Position follows route; ETA to a stop ahead updates | Not yet run |
| Lock phone / switch app | Updates may pause; commuter marks stale, hides ETA | Not yet run |
| Restore visible driver page | Fresh location recovers; Resume is available after refresh | Not yet run |
| Disable driver mobile data/Wi-Fi, restore | Stale ETA hidden, same trip recovers | Not yet run |
| Disable commuter internet, restore | Arrivals hidden; reconnect gets current state | Not yet run |
| Two different phones / driver sessions | Different bus IDs tracked independently | Not yet run |
| End one bus with another still active | Only ended bus disappears | Not yet run |
| Reload driver page mid-trip | Own trip restored; sharing requires Resume | Not yet run |
| Stop and restart Node | Trips cleared; log in and start again | Not yet run |
| Review exact Bus51 stops and return route with operator | Corrections recorded before rider pilot | Not yet run |
| Compare predicted vs actual arrivals at 10+ stops | Record absolute error; tune assumptions from evidence | Not yet run |

Do not use the demo as a dependable commuter service until the operator, foreground tracking limitations, access control, hosting, and arrival accuracy have been validated. Demo code 1234 is shared access, not individual driver identity.
