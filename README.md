# Stochastic Studio

Interactive visualizations of Brownian motion, the reflection principle, Girsanov’s theorem and geometric Brownian motion (GBM). Version 63 includes custom sweeps, time progression, chapter notes and full-screen controls.

In **GBM → Greeks**, compare the Black–Scholes call value, Delta, Gamma, Vega and daily Theta across spot prices and times to expiry. Open **Concept, equations & visualization** for the Theta decomposition and the comparison across moneyness.

## Run locally

With Python 3 installed, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist` from the project root. Open http://127.0.0.1:8080/ in a browser. No build step is needed.

[Open the local Theta surface](http://127.0.0.1:8080/?view=greeks&greek=theta&time=progression#gbm)

## Restore the version history

Run `git clone stochastic-studio.bundle restored-studio` to recover all 63 source snapshots on main through version 63. The public history uses a GitHub no-reply address, so its commit IDs differ from the originals. The bundle includes the original hosting manifest. Browser preferences and active simulations are local to each browser.

The version 7 checkpoint and two endpoint color studies document earlier design work.
