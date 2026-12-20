# Parlay Machine

A static NBA player-prop research dashboard for 1xBet market review.

## What works
- GitHub Pages dashboard with a five-step NBA parlay builder.
- Scheduled NBA player game-log refresh using ESPN's public scoreboard and game-summary endpoints.
- Local 1xBet market import from the Chrome extension's JSON capture.
- The builder matches imported player/stat/line/price records against recent NBA game logs, excludes banned players, calculates recent hit frequencies (pushes excluded), and displays hypothetical combined odds and returns.
- Local browser bet tracker. No bet placement automation.

## 1xBet odds workflow
1. Open an NBA event on 1xBet.
2. Use the Parlay Machine Chrome extension to scan the currently rendered event page.
3. Download the capture JSON.
4. In the website's Daily research desk, import that JSON under **1xBet market feed**.
5. Review every extracted selection against the live 1xBet page before relying on it.

The extension reads visible rendered page content. It cannot guarantee that every collapsed, lazy-loaded, or separately navigated player market is captured. The website only accepts records when it can identify a player, stat, line, and decimal odds. If a market is not recognised, it is omitted rather than guessed.

## Data and limitations
- NBA player game logs refresh every six hours through GitHub Actions.
- Historical hit frequency is not a forecast, calibrated probability, or guarantee.
- The simple hit-rate calculation excludes games exactly equal to the line (pushes).
- Imported odds are stored in the current browser's local storage; they are not shared across devices or automatically synced to GitHub Pages.
- No bets are placed. Always confirm current prices, player, market period and line on 1xBet.

## Deployment
The repository includes GitHub Pages deployment and NBA data refresh workflows. In **Settings → Pages**, select **GitHub Actions** as the build and deployment source if it is not already selected.
