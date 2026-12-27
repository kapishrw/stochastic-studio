# Stochastic Studio

Explore stochastic processes through simulated paths, distributions and pricing experiments.
The [public Studio](https://stochastic-studio.satiny-glade-9751.chatgpt.site/) has seven chapters and 24 views.
Each chapter includes a Concepts panel, worked examples and a guide to reading its plots.

## Explore the chapters

| Chapter | A place to start |
| --- | --- |
| [Genesis](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=sculpture#genesis) | Change the drift and compare the path cloud with its Gaussian density. |
| [Reflection](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=single#reflection) | Reflect one Brownian path at its first barrier hit. |
| [Girsanov](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=surfaces#girsanov) | Compare the two densities under a change of measure. |
| [Geometric Brownian motion](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=greeks&greek=theta&time=progression#gbm) | Explore the Black–Scholes call and its Greeks over spot and time to expiry. |
| [Heston](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=conditional#heston) | Condition terminal price on variance or reverse the conditioning. |
| [Change of numeraire](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=covariance#numeraire) | See how covariance shifts the drift and the expected terminal level. |
| [Local volatility](https://stochastic-studio.satiny-glade-9751.chatgpt.site/?view=calls#local-vol) | Compare marginal distributions and call prices across three models. |

Under **Sweeps**, use **Custom sweep** for presets and multi-parameter loops.
Set equal limits to hold a parameter fixed. **Plot range** controls the visible window.
Use **Uniform sweep** to vary one parameter at a time. Saved sweeps and scenes are stored in the browser for the current origin.

## Run locally

Serve the files in `dist/` directly. No build or package installation is required.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local Studio](http://127.0.0.1:8080/). Run the test suite from the repository root with Node.js 24.

```sh
node --test tests/*.cjs
```

## Recover published versions

`stochastic-studio.bundle` contains 112 source snapshots through the published v112.
The public archive uses a GitHub no-reply identity, so its commit IDs differ from the hosting repository.
Every restored source tree was checked against the corresponding original, including the hosting manifest.
Browser data is separate.

```sh
git bundle verify stochastic-studio.bundle
git clone -b main stochastic-studio.bundle restored-studio
git -C restored-studio log --oneline
```

The version 7 checkpoint and the two endpoint color studies document earlier design work.
