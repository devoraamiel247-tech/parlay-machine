import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

BASE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba"
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "Mozilla/5.0 (compatible; ParlayMachine/1.0)", "Accept": "application/json"})
STAT_MAP = {"PTS":"points","REB":"rebounds","AST":"assists","FG3M":"threePointFieldGoalsMade","STL":"steals","BLK":"blocks","TOV":"turnovers"}

def get_json(url, params=None):
    response = SESSION.get(url, params=params, timeout=25)
    response.raise_for_status()
    return response.json()

def extract_players(summary, event_id, game_date):
    rows=[]
    box=summary.get("boxscore") or {}
    # ESPN reports the 3-point field goal column as made-attempted (for example, "3-8").
    # Build an opponent lookup from the event header so every player row has a matchup.
    opponent_by_abbr={}
    header=summary.get("header") or {}
    competitions=header.get("competitions") or []
    if competitions:
        competitors=competitions[0].get("competitors") or []
        for competitor in competitors:
            team=competitor.get("team") or {}
            abbr=team.get("abbreviation") or ""
            opponent=next((c.get("team") or {} for c in competitors
                           if (c.get("team") or {}).get("abbreviation") != abbr), {})
            opponent_by_abbr[abbr]=opponent.get("abbreviation") or opponent.get("shortDisplayName") or ""
    for team in box.get("players",[]) or []:
        team_name=team.get("team") or {}
        team_abbr=team_name.get("abbreviation") or team_name.get("shortDisplayName") or ""
        for group in team.get("statistics",[]) or []:
            labels=group.get("labels") or []
            athletes=group.get("athletes") or []
            for item in athletes:
                athlete=item.get("athlete") or {}
                stats=item.get("stats") or []
                values=dict(zip(labels,stats))
                def val(*keys):
                    for key in keys:
                        v=values.get(key)
                        if v not in (None,"--","-",""):
                            try:return float(str(v).replace(",",""))
                            except (TypeError,ValueError): pass
                    return 0.0
                minutes=values.get("MIN") or values.get("minutes") or "0"
                try:
                    if ":" in str(minutes):
                        mm,ss=str(minutes).split(":"); minutes_num=float(mm)+float(ss)/60
                    else: minutes_num=float(minutes)
                except Exception: minutes_num=0.0
                name=athlete.get("displayName") or athlete.get("fullName")
                if not name: continue
                three_pt=values.get("3PT") or values.get("3PM") or values.get("threePointFieldGoalsMade") or 0
                # "3PT" is normally a made-attempted string, so retain the made count.
                if isinstance(three_pt,str) and "-" in three_pt:
                    three_pt=three_pt.split("-",1)[0]
                try:
                    three_pt_made=float(three_pt)
                except (TypeError,ValueError):
                    three_pt_made=0.0
                opponent=opponent_by_abbr.get(team_abbr,"")
                matchup=(f"{team_abbr} vs {opponent}" if opponent else "")
                rows.append({
                    "PLAYER_ID":str(athlete.get("id") or name),
                    "PLAYER_NAME":name,
                    "TEAM_ABBREVIATION":team_abbr,
                    "GAME_ID":str(event_id),
                    "GAME_DATE":game_date,
                    "MATCHUP":matchup,
                    "MIN":minutes_num,
                    "PTS":val("PTS","points"),
                    "REB":val("REB","rebounds"),
                    "AST":val("AST","assists"),
                    "FG3M":three_pt_made,
                    "STL":val("STL","steals"),
                    "BLK":val("BLK","blocks"),
                    "TOV":val("TO","TOV","turnovers")
                })
    return rows

def main():
    today=datetime.now(timezone.utc).date()
    start=today-timedelta(days=35)
    all_rows=[]
    seen=set()
    errors=[]
    for offset in range((today-start).days+1):
        day=start+timedelta(days=offset)
        date_str=day.strftime("%Y%m%d")
        try:
            board=get_json(BASE+"/scoreboard",{"dates":date_str,"limit":500})
            events=board.get("events",[]) or []
            for event in events:
                event_id=event.get("id")
                if not event_id or event_id in seen: continue
                seen.add(event_id)
                try:
                    summary=get_json(BASE+"/summary",{"event":event_id})
                    rows=extract_players(summary,event_id,day.isoformat())
                    all_rows.extend(rows)
                except Exception as exc:
                    errors.append({"event":event_id,"error":str(exc)})
                time.sleep(0.15)
        except Exception as exc:
            errors.append({"date":date_str,"error":str(exc)})
        time.sleep(0.1)
    if not all_rows:
        raise RuntimeError("ESPN returned no player box-score rows. Errors: "+json.dumps(errors[:5]))
    all_rows.sort(key=lambda r:(r["PLAYER_NAME"],r["GAME_DATE"]),reverse=False)
    payload={
        "source":"ESPN public scoreboard and game-summary JSON endpoints",
        "generated_at_utc":datetime.now(timezone.utc).isoformat(),
        "date_range":{"start":start.isoformat(),"end":today.isoformat()},
        "row_count":len(all_rows),
        "games_seen":len(seen),
        "errors":errors[:30],
        "records":all_rows,
        "notice":"Recent completed-game box scores only; coverage depends on ESPN public endpoint availability. No sportsbook odds are included."
    }
    Path("data").mkdir(exist_ok=True)
    Path("data/player_game_logs.json").write_text(json.dumps(payload,separators=(",",":")),encoding="utf-8")
    print(f"Saved {len(all_rows)} player-game rows from {len(seen)} games. Partial endpoint errors: {len(errors)}")

if __name__=="__main__": main()
