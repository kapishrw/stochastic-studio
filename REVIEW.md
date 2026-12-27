# Stochastic Studio code review

The [v112 snapshot](https://github.com/kapishrw/stochastic-studio/commit/d570a3c2bca5dbc8290965f67c864985474985cc) is the baseline. The changes below are in GitHub. The hosted site and the recovery bundle remain at v112.

## Findings and fixes

| Area | What changed |
| --- | --- |
| Saved work | A second tab could delete a different scene at a stale index or remove an edited sweep. Scene deletion checks the original list and sweep deletion checks the original record. Read failures block writes. Existing storage keys and unknown records are preserved. |
| Startup | Numeraire and Local Volatility were building a Brownian sample they never used. The first four chapters now initialize it on demand. |
| Genesis and Reflection | Sample growth resizes the endpoint array once per update. Cumulative bridge counts are prepared only when queried. One-sided bridge estimates and the grouped endpoint rules stay in place. |
| Girsanov | Broad peak selection reuses a bounded set of path priorities for the same sample. Narrow regions and changing sample sizes use direct selection. The hidden second histogram is skipped when unnecessary. |
| GBM | Paths only skips the density mesh. Wealth shares use a numeric sort for the individual prefix and merge it with already ordered groups. |
| Heston | Increasing the sample size extends seeded shock buffers. Option calculations can reuse a sorted endpoint sample for each model while the strike changes. |
| Numeraire | Seeded draws grow on demand. The display requests just the visible path pairs and reuses simulation results across presentation changes. Every endpoint still enters the estimates. |
| Local volatility | The fit consumes each Heston history in order, using one pair of temporary rows and per-date bins. At 10,000 paths and 240 steps this replaces 38.56 MB of price and variance history arrays with about 0.93 MB of rows and bin accumulators. That estimate excludes shocks, endpoints, the fitted surface and JS object overhead. |
| Organization | Named chapter routes replace a mixture of booleans and indices. Axes, shared numerical helpers, scene storage and stylesheet rules have separate files. The sweep stop function no longer shadows the browser's window.stop. |

## Verification

The 250 baseline tests passed before review. The revised suite passed 276 tests, including new coverage for numerical equivalence, work avoided, malformed saved collections and stale deletions. The statistics test now covers all 24 views.

The DOM suite checked 18 entry URLs, 42 directed chapter switches, all 24 views and all 77 built-in presets. It advances the animation clock, exercises the controls and checks plot coordinates and Concepts alignment. Its canvas records calls. Pixel output, real touchpad behavior and browser frame rates still require visual testing.

A separate comparison against v112 used six seeded parameter sets totaling 20,436 paths per model. Heston endpoints, both call simulation outputs, local-model endpoints, 90 local variance probes, 18 pricing probes and the Numeraire samples agreed exactly. Cases included zero variance shocks, both correlation endpoints, a partial final step and the largest 10,000-path grid. These checks verify consistency with the baseline. They do not establish accuracy for every parameter combination.

## Measurements

Median elapsed time in milliseconds on Node 24.24.0, Linux x64, after one warm-up. Each test uses five measured runs except the Heston sweep, which uses three. The timer excludes browser rendering and file loading. Timings vary by machine.

| Computation | Published v112 | Reviewed |
| --- | ---: | ---: |
| Two local fits with 10,000 paths, 240 steps and cached random shocks | 428.67 | 395.92 |
| 100 strike changes on a fixed fit with 10,000 endpoints per model | 168.01 | 0.27 |
| Heston count sweep through 39 sizes, short horizon using two of 240 steps | 2,687.82 | 134.22 |
| Ten new Numeraire seeds, 1,000 endpoints and 52 requested path pairs | 82.20 | 26.64 |

Reproduce the comparison from the project root with an unused directory for the published snapshot.

```sh
git clone -b main stochastic-studio.bundle ../studio-v112
node checks/bench.cjs ../studio-v112/dist
node checks/bench.cjs
```

## Remaining engineering risks

- A complete local refit is still expensive and runs on the browser main thread. For large grids, a worker that discards superseded requests would be the next performance improvement. Strike-only timing does not predict full-surface animation speed.
- The scripts still share mutable state. Keep new numerical kernels independent of the DOM. Move remaining script fragments used by test fixtures to explicit functions as those areas change.
- Device storage is local to an origin. The new stale-record checks protect ordinary multi-tab edits. They do not provide transaction isolation for simultaneous writes.
