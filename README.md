# Royal Poker Arena: Complete Android Poker Game & Full-Stack Platform

A commercial-grade, fully functional Texas Hold'em poker mobile game for Android built with **React Native (Expo)**, **TypeScript**, **Python (FastAPI + WebSockets)**, and **PostgreSQL / SQLite**. 

Features an authoritative server game engine, exact side-pot calculations, 5 distinct AI personality models, real-time online multiplayer rooms, tournament arena, team poker variant, an interactive poker coach, and strategy challenges.

---

## 🌟 Key Features

### 1. Game Modes
1. **Play vs 5 Computer Opponents:** Single-player table against 5 distinct AI opponents (Beginner, Casual, Aggressive, Defensive, Expert).
2. **Play with Friends (Multiplayer):** Create private tables, generate 6-character room codes (e.g. `POK789`), real-time WebSocket state synchronization, and reconnection handling.
3. **Practice Mode:** Integrated poker coach displaying made hand strength, break-even pot odds, and suggested actions.
4. **Team Mode:** Red Wolves, Blue Sharks, and Green Vipers with collective team chip leaderboards and cooperative scoring.
5. **Tournament Mode:** Multi-round tournament with increasing blind structures, elimination knockouts, and championship tracking.
6. **Free-Play Mode:** Pure virtual chips with no real-money gambling.
7. **Challenge Mode:** Interactive strategy puzzles testing pot odds calculation, river bluff catching, extracting value with quads, and short-stack push/fold strategy.

### 2. Beginner to Pro Learning System
- **Beginner:** Complete hand rankings hierarchy guide, highlighted legal actions, and simple move suggestions.
- **Intermediate:** Real-time pot odds calculations, break-even equity requirements, and post-hand showdown summaries.
- **Advanced:** AI decision rationale engine displaying mathematical equity estimates, pot odds comparison, and strategic rationale behind each move.

### 3. Server-Authoritative Texas Hold'em Engine
- **Fair Play & Security:** Server generates cards using cryptographic RNG (`secrets` module); clients never receive opponents' private cards until valid showdown.
- **Rule Verification:** Full Texas Hold'em betting flow (preflop, flop, turn, river, showdown).
- **Side Pots & Ties:** Precise side pot division for multi-way all-ins with uneven stacks and split-pot odd chip resolution.
- **Full-Raise Reopening Rule:** Enforces that only raises equal to or greater than the minimum raise reopen betting for players who already acted.
- **Chip Conservation:** Total chips across all players are strictly conserved before and after every hand.

### 4. 5 Intelligent Computer Opponents
- **Expert:** Uses Monte Carlo simulations (300+ runouts), pot odds, expected value (EV), and mixed frequencies.
- **Aggressive:** Bets and raises frequently, punishes weak checks, and continuation bets.
- **Defensive:** Tight-passive rock strategy, only enters pots with premium hands.
- **Bluffing:** Exploits dry board textures and scare cards to represent monster hands.
- **Casual:** Standard ABC poker based on straightforward hand strength.
- **Beginner:** Passive novice calling small bets and folding to pressure.

### 5. Realistic Mobile Poker Table UI (Portrait Mode)
- Dark green felt oval poker table with mahogany wooden outer rail.
- 6 seats arranged around the table (Hero at bottom center + 5 AI/human opponents).
- Dealer button ('D'), Small Blind ('SB'), and Big Blind ('BB') markers.
- Community cards in the center with pot chip stacks.
- Smooth card dealing, winning card golden highlights, and showdown celebration modal.
- Touch-friendly large action buttons: Fold, Check, Call, Bet, Raise, All-in.
- Interactive raise slider with quick pot fraction presets (Min, 1/2 Pot, 3/4 Pot, Pot, Max) and numeric chip stepper (+/-).
- Sound effects and haptic vibration feedback with toggle controls.

---

## 🏗️ Project Architecture

```
c:\My_poker\
├── mobile/                          # React Native & Expo Mobile Application
│   ├── App.tsx                      # App entry point & screen navigation
│   ├── app.json                     # Expo configuration (package: com.royalpoker.arena, portrait)
│   ├── eas.json                     # EAS Build configuration for Android APK
│   ├── package.json
│   ├── tsconfig.json
│   ├── android/                     # Prebuilt native Android project (Gradle, AndroidManifest)
│   ├── assets/                      # App icon, adaptive icon, splash screen
│   └── src/
│       ├── types/poker.ts           # Shared TypeScript interfaces
│       ├── services/
│       │   ├── api.ts               # REST API client
│       │   ├── websocket.ts         # Real-time WebSocket game connection
│       │   └── sound.ts             # Sound & haptic vibration controller
│       ├── components/
│       │   ├── cards/PokerCard.tsx  # Mobile playing card with suits, ranks, flip
│       │   ├── table/
│       │   │   ├── OvalPokerTable.tsx # 6-max oval felt table layout
│       │   │   ├── PlayerSeat.tsx     # Player avatar, timer ring, cards, chips
│       │   │   └── ChipStack.tsx      # Multi-denomination chip stacks
│       │   ├── controls/
│       │   │   ├── ActionControls.tsx # Touch-friendly action buttons
│       │   │   └── RaiseSlider.tsx    # Sizing slider & chip steppers
│       │   ├── tutor/TutorDrawer.tsx  # Pot odds & AI rationale drawer
│       │   └── modals/
│       │       ├── HandRankingsModal.tsx # Hand hierarchy cheat sheet
│       │       └── ShowdownModal.tsx     # Winner awards celebration
│       └── screens/
│           ├── HomeScreen.tsx         # Main Menu
│           ├── PokerTableScreen.tsx   # Core gameplay screen
│           ├── LobbyScreen.tsx        # Private room lobby
│           ├── ChallengesScreen.tsx   # Strategy puzzles
│           └── StatsScreen.tsx        # Career performance dashboard
├── backend/                         # Python FastAPI Backend
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point & WebSocket router
│   │   ├── database.py              # SQLite / PostgreSQL engine
│   │   ├── models/                  # Database models (User, Stats, History, Achievement)
│   │   ├── schemas.py               # Pydantic schemas
│   │   ├── engine/
│   │   │   ├── cards.py / card.py   # Card & Deck logic
│   │   │   ├── evaluator.py         # 10-tier hand evaluator with kickers & wheel
│   │   │   ├── betting.py           # Betting state machine & reopening rules
│   │   │   ├── pots.py / pot.py     # Main pot & side pot calculator
│   │   │   ├── table.py             # Seats & statuses
│   │   │   └── game.py              # Texas Hold'em lifecycle orchestrator
│   │   ├── ai/
│   │   │   ├── equity.py            # Monte Carlo equity simulation
│   │   │   └── decision_maker.py    # 6 AI bot profiles & reasoning
│   │   ├── multiplayer/             # Room & connection manager
│   │   ├── tournament/              # Blind schedules & elimination
│   │   ├── challenges/              # Strategy puzzle scenarios
│   │   └── routers/                 # REST endpoints
│   ├── tests/                       # 20 Pytest automated tests
│   ├── requirements.txt
│   └── Dockerfile
├── docker-compose.yml               # Containerized full-stack deployment
├── .env.example
└── README.md
```

---

## 🚀 Quick Start Guide

### 1. Run Automated Backend Tests
Verify the complete rules engine, side pots, chip conservation, AI logic, and APIs:
```bash
python -m pytest backend/tests -v
```
*(All 20 unit tests pass in ~3 seconds)*

### 2. Start Backend Server
```bash
uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```
- API Health Check: `http://localhost:8000/api/health`
- Interactive API Docs: `http://localhost:8000/docs`

### 3. Run Mobile App on Android Device or Emulator
```bash
cd mobile
npm start
```
- **On Physical Android Phone:** Install the **Expo Go** app from Google Play Store, open Expo Go, and scan the terminal QR code.
- **On Android Emulator:** Press `a` in the terminal to launch the app on the emulator.

---

## 📱 Android APK Build Instructions

### Option A: Cloud APK Build with EAS (Recommended, zero local SDK required)
1. Install EAS CLI:
   ```bash
   npm install -g eas-cli
   ```
2. Log in to your free Expo account:
   ```bash
   eas login
   ```
3. Run the APK build command:
   ```bash
   cd mobile
   eas build -p android --profile preview
   ```
4. EAS generates a direct download link and QR code for the signed `.apk` file that installs directly onto any Android phone.

### Option B: Local Android Studio / Gradle APK Build
1. Make sure Android SDK (`ANDROID_HOME`) and Java 17+ are installed.
2. In the `mobile/android` directory, run:
   ```bash
   cd mobile/android
   ./gradlew assembleRelease
   ```
3. The generated release APK will be located at:
   `mobile/android/app/build/outputs/apk/release/app-release.apk`

---

## 🧪 Testing Coverage (20/20 Passed)

The automated test suite (`backend/tests/`) covers:
1. `test_card_creation_and_string_representation`: Suit and rank validation.
2. `test_deck_unique_and_draw`: Deck integrity, 52-card uniqueness, pop mechanics.
3. `test_hand_evaluator_royal_flush`: Straight flush & royal flush ranking.
4. `test_hand_evaluator_wheel_straight`: Ace-low (A-2-3-4-5) wheel straight vs 6-high straight.
5. `test_hand_evaluator_two_pair_kickers`: Exact kicker tie-breakers for two pairs.
6. `test_hand_evaluator_quads_over_full_house`: Quad 8s beating Aces-full of Kings.
7. `test_side_pots_calculation`: 3-way all-in side pot tier computation.
8. `test_game_uncontested_fold`: Immediate pot award when opponents fold preflop.
9. `test_game_full_hand_to_showdown`: Complete preflop, flop, turn, river, and showdown progression.
10. `test_chip_conservation`: Strict chip conservation check across all players and pot.
11. `test_uncalled_bet_refund`: Automatic refund of uncalled bets facing short all-ins.
12. `test_equity_pocket_aces_vs_random`: Monte Carlo equity validation (AA > 80%).
13. `test_equity_72_offsuit_lower`: 72o low win rate verification.
14. `test_all_personalities_generate_legal_actions`: Validation that all 6 bot types generate legal actions and explanations.
15. `test_tournament_blind_progression`: Automatic blind increases on schedule.
16. `test_tournament_player_elimination`: Knockout detection and rank attribution.
17. `test_team_manager_assignment_and_scores`: Multi-team chip aggregation.
18. `test_health`: API readiness.
19. `test_create_and_list_rooms`: REST room creation and discovery.
20. `test_challenges_flow`: Puzzle retrieval and validation.

---

## ⚖️ Security and Responsible Gaming

- **Pure Virtual Chips:** This application operates solely on virtual chips for educational, recreational, and strategic improvement purposes. It contains **no real-money betting, deposits, or cash withdrawals**.
- **Server Authority:** Game state, shuffling, dealing, and pot calculations are strictly processed on the backend server.
