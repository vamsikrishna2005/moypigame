export interface CardData {
  rank: number;
  rank_label: string;
  suit: string;
  symbol: string;
  color: 'red' | 'black';
  display: string;
  notation: string;
  hidden?: boolean;
}

export interface PlayerData {
  id: string;
  name: string;
  chips: number;
  seat_number: number;
  is_ai: boolean;
  ai_personality?: string;
  team_id?: string;
  avatar: string;
  status: 'active' | 'folded' | 'all_in' | 'waiting' | 'sitting_out' | 'eliminated';
  current_bet: number;
  total_bet_in_hand: number;
  cards: CardData[];
  card_count: number;
  acted_in_round: boolean;
}

export interface LegalActions {
  player_id: string;
  actions: ('fold' | 'check' | 'call' | 'bet' | 'raise' | 'all_in')[];
  to_call: number;
  call_amount: number;
  current_bet: number;
  highest_bet: number;
  min_raise_total: number;
  max_raise_total: number;
  pot_total: number;
}

export interface PotAwardData {
  player_id: string;
  amount: number;
  reason: string;
}

export interface HandEvaluationData {
  rank_type: number;
  rank_name: string;
  description: string;
  kickers_explanation: string;
  best_cards: CardData[];
  score: number[];
}

export interface ShowdownPlayerSummary {
  player_id: string;
  player_name: string;
  cards: CardData[];
  evaluation: HandEvaluationData;
}

export interface HandSummaryData {
  type: 'uncontested' | 'showdown';
  winner_id?: string;
  winner_name?: string;
  winner_ids?: string[];
  winning_hand_name?: string;
  total_pot: number;
  awards: PotAwardData[];
  community_cards: CardData[];
  showdown_players: ShowdownPlayerSummary[];
}

export interface ActionLog {
  player_id: string;
  player_name: string;
  action: string;
  amount: number;
  total_bet?: number;
  street: string;
}

export interface PotSummary {
  name: string;
  amount: number;
  eligible_player_ids: string[];
}

export interface GameState {
  table_id: string;
  hand_number: number;
  street: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown' | 'completed';
  small_blind: number;
  big_blind: number;
  button_idx: number;
  dealer_player_id?: string | null;
  sb_player_id?: string | null;
  bb_player_id?: string | null;
  current_actor_id: string | null;
  highest_bet: number;
  pot_total: number;
  pots?: PotSummary[];
  hero_hand_description?: string | null;
  community_cards: CardData[];
  players: PlayerData[];
  legal_actions: LegalActions | null;
  hand_summary: HandSummaryData | null;
  action_history: ActionLog[];
}

export interface TeamScore {
  team_id: string;
  team_name: string;
  color: string;
  total_chips: number;
  active_members: number;
  members: { id: string; name: string; chips: number }[];
}

export interface TournamentState {
  level: number;
  small_blind: number;
  big_blind: number;
  is_finished: boolean;
  eliminated: { id: string; name: string; rank: number; chips: number }[];
}

export interface RoomState {
  room_code: string;
  room_name: string;
  host_id: string;
  game_mode: 'cash' | 'tournament' | 'team' | 'practice';
  max_players: number;
  min_players?: number;
  player_count?: number;
  can_start?: boolean;
  small_blind?: number;
  big_blind?: number;
  min_buy_in?: number;
  max_buy_in?: number;
  is_started: boolean;
  is_closed?: boolean;
  spectator_count: number;
  disconnected_player_ids?: string[];
  turn_timeout_seconds?: number;
  turn_deadline?: number | null;
  turn_remaining_seconds?: number | null;
  auto_next_hand_seconds?: number;
  next_hand_deadline?: number | null;
  next_hand_remaining_seconds?: number | null;
  server_time?: number;
  game_state: GameState;
  team_scores: TeamScore[] | null;
  tournament_state: TournamentState | null;
  last_ai_explanation: { player_name: string; action: string; explanation: string } | null;
}

export interface ChipTransaction {
  id: number;
  user_id: string;
  tx_type: string;
  amount: number;
  balance_after: number;
  room_code?: string | null;
  description: string;
  created_at: string;
}

export interface Challenge {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  category: string;
  description: string;
  hero_cards: string[];
  community_cards: string[];
  pot_before_bet: number;
  opponent_bet: number;
  hero_chips: number;
  options: { id: string; label: string }[];
}

export interface UserStats {
  user_id: string;
  hands_played: number;
  hands_won: number;
  win_rate: number;
  showdowns_won: number;
  total_chips_won: number;
  vpip_pct: number;
  pfr_pct: number;
  fold_frequency: number;
  aggression_factor: number;
  tournaments_played: number;
  tournaments_won: number;
  best_winning_hand?: string;
}
