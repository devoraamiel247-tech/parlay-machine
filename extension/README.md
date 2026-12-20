# Parlay Machine — 1xBet Capture (Chrome)

First-pass local Chrome extension for capturing content visibly rendered on a user's 1xBet page.

## Install
1. Download the repository ZIP from GitHub and extract it.
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the repository's `extension` folder.
5. Open an NBA event at `https://1xlite-44735.pro`.
6. Expand **Players' stats** and the market groups you want captured.
7. Click the Parlay Machine extension icon, then **SCAN THIS 1XBET TAB**.
8. Download the JSON capture.

## Scope and limitations
- Reads visible page text only on the specified 1xBet domain.
- Captures event URL/title, visible text blocks, market-tab labels and heuristic candidate rows near decimal prices.
- Does not read credentials or cookies, call private APIs, bypass access controls, or place bets.
- Candidate rows are not yet a validated structured odds feed. A real page capture is required to tune the parser to the actual DOM.

## Privacy
The scan runs locally in the active tab. The downloaded JSON stays on your computer unless you choose to share it.
