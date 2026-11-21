from __future__ import annotations
from typing import Dict, List, Any


class TeamManager:
    """
    Tracks team points, collective chip stacks, and provides team leaderboards.
    """

    def __init__(self):
        # team_id -> {"name": str, "color": str, "player_ids": list[str]}
        self.teams: Dict[str, Dict[str, Any]] = {
            "team_red": {"id": "team_red", "name": "Red Wolves", "color": "#ef4444", "members": []},
            "team_blue": {"id": "team_blue", "name": "Blue Sharks", "color": "#3b82f6", "members": []},
            "team_green": {"id": "team_green", "name": "Green Vipers", "color": "#10b981", "members": []},
        }

    def assign_player(self, player_id: str, team_id: str) -> None:
        for t in self.teams.values():
            if player_id in t["members"]:
                t["members"].remove(player_id)
        if team_id in self.teams:
            self.teams[team_id]["members"].append(player_id)

    def get_team_scores(self, players: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        player_map = {p["id"]: p for p in players}
        scores = []
        for t_id, data in self.teams.items():
            total_chips = sum(player_map[pid]["chips"] for pid in data["members"] if pid in player_map)
            active_count = sum(1 for pid in data["members"] if pid in player_map and player_map[pid]["chips"] > 0)
            scores.append({
                "team_id": t_id,
                "team_name": data["name"],
                "color": data["color"],
                "total_chips": total_chips,
                "active_members": active_count,
                "members": [
                    {"id": pid, "name": player_map[pid]["name"], "chips": player_map[pid]["chips"]}
                    for pid in data["members"] if pid in player_map
                ]
            })
        scores.sort(key=lambda x: x["total_chips"], reverse=True)
        return scores
