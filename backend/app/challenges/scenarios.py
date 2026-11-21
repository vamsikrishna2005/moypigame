from __future__ import annotations
from typing import List, Dict, Any

CHALLENGES: List[Dict[str, Any]] = [
    {
        "id": "chal_pot_odds",
        "title": "Pot Odds: The Nut Flush Draw",
        "difficulty": "Intermediate",
        "category": "Math & Equity",
        "description": "On the turn, the pot is $120. Your opponent bets $30. You hold the Ace-high flush draw (9 outs). Should you Call or Fold?",
        "hero_cards": ["Ah", "4h"],
        "community_cards": ["Kh", "9h", "2c", "7d"],
        "pot_before_bet": 120,
        "opponent_bet": 30,
        "hero_chips": 500,
        "options": [
            {"id": "call", "label": "Call ($30)", "is_correct": True},
            {"id": "fold", "label": "Fold", "is_correct": False},
            {"id": "all_in", "label": "All-In ($500)", "is_correct": False}
        ],
        "explanation": "Correct! You need to call $30 to win a total pot of $180 ($120 + $30 + $30). Your pot odds are 30/180 = 16.7%. With 9 flush outs on the river, your win probability is roughly 19.6% (Rule of 2). Since your equity (19.6%) > pot odds (16.7%), this is a clear profitable call (+EV)!"
    },
    {
        "id": "chal_bluff_catcher",
        "title": "River Bluff Catching",
        "difficulty": "Advanced",
        "category": "Psychology & Reads",
        "description": "Board ran out dry with no flushes or straights. Opponent checked flop and turn, then suddenly shoves $150 into a $60 pot on a 2♥ river. You hold second pair with Top Kicker.",
        "hero_cards": ["As", "Jd"],
        "community_cards": ["Ks", "Jc", "4h", "8d", "2h"],
        "pot_before_bet": 60,
        "opponent_bet": 150,
        "hero_chips": 300,
        "options": [
            {"id": "call", "label": "Call ($150)", "is_correct": True},
            {"id": "fold", "label": "Fold", "is_correct": False}
        ],
        "explanation": "Correct! Opponent's line is highly polarized: checking both flop and turn indicates no King or set. A massive 2.5x pot overbet on an inconsequential 2♥ river is classic missed-draw aggression. Your Ace-Jack is a textbook bluff-catcher here!"
    },
    {
        "id": "chal_value_quads",
        "title": "Extracting Maximum Value",
        "difficulty": "Beginner",
        "category": "Value Betting",
        "description": "You flopped Four of a Kind Tens! You are in position on the river against an aggressive player who just checked to you. Pot is $100. How do you extract maximum chips?",
        "hero_cards": ["Ts", "Td"],
        "community_cards": ["Th", "Tc", "7s", "2d", "Kh"],
        "pot_before_bet": 100,
        "opponent_bet": 0,
        "hero_chips": 400,
        "options": [
            {"id": "bet_half", "label": "Bet Half Pot ($50)", "is_correct": True},
            {"id": "all_in", "label": "Overbet All-In ($400)", "is_correct": False},
            {"id": "check", "label": "Check Back", "is_correct": False}
        ],
        "explanation": "Correct! When you have the absolute immortal nuts (quads), shoving all-in for 4x pot will scare away hands like top pair King or pocket pairs. A reasonable bet of $50–$70 gets called by mediocre hands!"
    },
    {
        "id": "chal_hero_fold",
        "title": "The Discipline of the Hero Fold",
        "difficulty": "Advanced",
        "category": "Risk Management",
        "description": "You hold Two Pair (Kings and Tens). The board shows 4 cards to a straight flush. A very conservative player bets $200 into a $70 pot. What should you do?",
        "hero_cards": ["Ks", "Ts"],
        "community_cards": ["Kd", "Td", "Jd", "Qd", "9d"],
        "pot_before_bet": 70,
        "opponent_bet": 200,
        "hero_chips": 600,
        "options": [
            {"id": "fold", "label": "Fold", "is_correct": True},
            {"id": "call", "label": "Call ($200)", "is_correct": False},
            {"id": "raise", "label": "Raise All-In", "is_correct": False}
        ],
        "explanation": "Correct! Any single Diamond makes a flush, and an Ace of any suit makes a Broadway straight. A defensive player making a massive bet on this board virtually always holds a high Diamond or Ace. Folding preserves your tournament life!"
    },
    {
        "id": "chal_short_stack",
        "title": "Tournament Push / Fold Strategy",
        "difficulty": "Intermediate",
        "category": "Tournament",
        "description": "Blinds are 100/200. You are on the Button with 1,400 chips (7 Big Blinds). Everyone folds to you. You hold Ace-Eight offsuit (A8o). What is your optimal move?",
        "hero_cards": ["Ac", "8s"],
        "community_cards": [],
        "pot_before_bet": 300,
        "opponent_bet": 0,
        "hero_chips": 1400,
        "options": [
            {"id": "all_in", "label": "Push All-In ($1,400)", "is_correct": True},
            {"id": "min_raise", "label": "Min-Raise to 400", "is_correct": False},
            {"id": "fold", "label": "Fold", "is_correct": False}
        ],
        "explanation": "Correct! When you are down to under 10 Big Blinds, you enter the push/fold zone. Min-raising leaves you pot-committed with an awkward stack. Shoving from late position with an Ace gives you both fold equity (stealing blinds) and showdown value if called!"
    }
]


def get_all_challenges() -> List[Dict[str, Any]]:
    return [
        {
            "id": c["id"],
            "title": c["title"],
            "difficulty": c["difficulty"],
            "category": c["category"],
            "description": c["description"],
            "hero_cards": c["hero_cards"],
            "community_cards": c["community_cards"],
            "pot_before_bet": c["pot_before_bet"],
            "opponent_bet": c["opponent_bet"],
            "hero_chips": c["hero_chips"],
            "options": [{"id": opt["id"], "label": opt["label"]} for opt in c["options"]],
        }
        for c in CHALLENGES
    ]


def verify_challenge_answer(challenge_id: str, selected_option_id: str) -> Dict[str, Any]:
    for c in CHALLENGES:
        if c["id"] == challenge_id:
            for opt in c["options"]:
                if opt["id"] == selected_option_id:
                    return {
                        "is_correct": opt["is_correct"],
                        "explanation": c["explanation"],
                        "challenge_id": challenge_id
                    }
    return {"is_correct": False, "explanation": "Challenge not found.", "challenge_id": challenge_id}
