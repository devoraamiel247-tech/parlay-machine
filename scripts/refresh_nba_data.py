import json
import os
import sys
import time
from datetime import datetime, timezone

import pandas as pd
from nba_api.stats.endpoints import leaguegamelog

SEASON_TYPE = "Regular Season"
SEASON = os.environ.get("NBA_SEASON")
if not SEASON:
    now = datetime.now(timezone.utc)
    start_year = now.year if now.month >= 10 else now.year - 1
    SEASON = f"{start_year}-{str(start_year + 1)[-2:]}"

def fetch_logs():
    last_error = None
    for attempt in range(1, 5):
        try:
            endpoint = leaguegamelog.LeagueGameLog(
                season=SEASON,
                player_or_team_abbreviation="P",
                season_type_all_star=SEASON_TYPE,
                direction="DESC",
                sorter="DATE",
                timeout=60,
            )
            frames = endpoint.get_data_frames()
            if not frames or frames[0].empty:
                raise RuntimeError("NBA endpoint returned an empty player game-log dataset.")
            df = frames[0]
            keep = [
                "SEASON_YEAR", "PLAYER_ID", "PLAYER_NAME", "TEAM_ABBREVIATION",
                "GAME_ID", "GAME_DATE", "MATCHUP", "WL", "MIN",
                "PTS", "REB", "AST", "FG3M", "STL", "BLK", "TOV",
            ]
            df = df[[c for c in keep if c in df.columns]].copy()
            df = df.where(pd.notnull(df), None)
            records = df.to_dict(orient="records")
            for row in records:
                for key, value in list(row.items()):
                    if hasattr(value, "item"):
                        row[key] = value.item()
                    if isinstance(row[key], float) and pd.isna(row[key]):
                        row[key] = None
            return records
        except Exception as exc:
            last_error = exc
            print(f"Attempt {attempt}/4 failed: {exc}", file=sys.stderr)
            if attempt < 4:
                time.sleep(attempt * 12)
    raise RuntimeError(f"Unable to retrieve NBA player game logs after retries: {last_error}")

def main():
    rows = fetch_logs()
    os.makedirs("data", exist_ok=True)
    payload = {
        "source": "NBA.com stats via nba_api (unofficial community client)",
        "season": SEASON,
        "season_type": SEASON_TYPE,
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "row_count": len(rows),
        "records": rows,
        "notice": "Data availability depends on NBA.com endpoint access. No odds are included.",
    }
    with open("data/player_game_logs.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"), default=str)
    print(f"Saved {len(rows)} player game-log rows for {SEASON}.")

if __name__ == "__main__":
    main()
