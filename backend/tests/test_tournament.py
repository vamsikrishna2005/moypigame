import pytest
from app.tournament.tournament import TournamentManager, BlindLevel
from app.tournament.team import TeamManager


def test_tournament_blind_progression():
    schedule = [
        BlindLevel(1, 10, 20, 2),
        BlindLevel(2, 20, 40, 2),
        BlindLevel(3, 50, 100, 2)
    ]
    tm = TournamentManager(tournament_id="t1", starting_chips=1000, blind_schedule=schedule)
    assert tm.current_blind_level.level == 1
    assert tm.current_blind_level.small_blind == 10

    # Hand 1
    res1 = tm.record_hand_completed([{"id": "p1", "name": "P1", "chips": 1200}, {"id": "p2", "name": "P2", "chips": 800}])
    assert res1["level_up"] is False

    # Hand 2 (reaches duration 2 -> triggers level up)
    res2 = tm.record_hand_completed([{"id": "p1", "name": "P1", "chips": 1500}, {"id": "p2", "name": "P2", "chips": 500}])
    assert res2["level_up"] is True
    assert res2["level"] == 2
    assert res2["small_blind"] == 20
    assert res2["big_blind"] == 40


def test_tournament_player_elimination():
    tm = TournamentManager(tournament_id="t2", starting_chips=1000)
    players = [
        {"id": "p1", "name": "Winner", "chips": 3000},
        {"id": "p2", "name": "Loser", "chips": 0}
    ]
    res = tm.record_hand_completed(players)
    assert res["is_finished"] is True
    assert len(res["new_eliminations"]) == 1
    assert res["new_eliminations"][0]["id"] == "p2"


def test_team_manager_assignment_and_scores():
    team_mgr = TeamManager()
    team_mgr.assign_player("p1", "team_red")
    team_mgr.assign_player("p2", "team_red")
    team_mgr.assign_player("p3", "team_blue")

    players = [
        {"id": "p1", "name": "Alpha", "chips": 1000},
        {"id": "p2", "name": "Beta", "chips": 1500},
        {"id": "p3", "name": "Gamma", "chips": 2000}
    ]

    scores = team_mgr.get_team_scores(players)
    red_score = [s for s in scores if s["team_id"] == "team_red"][0]
    blue_score = [s for s in scores if s["team_id"] == "team_blue"][0]

    assert red_score["total_chips"] == 2500
    assert blue_score["total_chips"] == 2000
