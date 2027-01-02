/// The Ludo rules engine. It is deterministic: it never rolls dice itself. Whoever runs the game
/// (the offline controller now, the server in Phase 2) rolls with a secure random source and
/// hands the value to [LudoGame.roll]. Players only ever choose *which token* to move; the
/// engine decides whether that is legal and what happens.
library;

import 'board.dart';
import 'rules.dart';

enum Phase { awaitingRoll, awaitingMove, gameOver }

enum SeatStatus {
  /// A person is playing this seat.
  active,

  /// Missed too many turns: the game plays for them until they act again.
  auto,

  /// Removed after too many missed turns (or left). A bot plays their tokens to the end.
  left,
}

/// One player at the table, playing one colour.
class Seat {
  final LudoColor color;
  final String name;

  /// Team number in 2 vs 2 (0 = red+yellow, 1 = green+blue), null in free-for-all.
  final int? team;

  SeatStatus status;
  int missedTurns;

  Seat({required this.color, required this.name, this.team, this.status = SeatStatus.active, this.missedTurns = 0});

  Map<String, Object?> toJson() => {
    'color': color.name,
    'name': name,
    'team': team,
    'status': status.name,
    'missedTurns': missedTurns,
  };

  factory Seat.fromJson(Map<String, Object?> j) => Seat(
    color: LudoColor.values.byName(j['color'] as String),
    name: j['name'] as String,
    team: j['team'] as int?,
    status: SeatStatus.values.byName(j['status'] as String? ?? 'active'),
    missedTurns: j['missedTurns'] as int? ?? 0,
  );
}

/// A legal move: token [token] of colour [color] goes from [from] to [to] (progress values).
class Move {
  final LudoColor color;
  final int token;
  final int from;
  final int to;

  /// Opponent tokens this move sends back to base.
  final List<({LudoColor color, int token})> cuts;

  const Move({required this.color, required this.token, required this.from, required this.to, this.cuts = const []});

  bool get opensToken => from == baseProgress;
  bool get reachesHome => to == homeProgress;

  /// Progress values the token passes through, ending at [to] (for hop-by-hop animation).
  List<int> get path => from == baseProgress ? [to] : [for (var p = from + 1; p <= to; p++) p];

  Map<String, Object?> toJson() => {
    'color': color.name,
    'token': token,
    'from': from,
    'to': to,
    'cuts': [
      for (final c in cuts) {'color': c.color.name, 'token': c.token},
    ],
  };

  @override
  String toString() => 'Move(${color.name}#$token $from->$to${cuts.isEmpty ? '' : ' cuts $cuts'})';
}

/// Something that happened, for animations, sounds, the game log and the server broadcast.
sealed class LudoEvent {
  const LudoEvent();
}

class RolledEvent extends LudoEvent {
  final LudoColor color;
  final int value;
  final List<Move> legalMoves;
  const RolledEvent(this.color, this.value, this.legalMoves);
}

class NoMovesEvent extends LudoEvent {
  final LudoColor color;
  const NoMovesEvent(this.color);
}

class ThreeSixesEvent extends LudoEvent {
  final LudoColor color;
  const ThreeSixesEvent(this.color);
}

class MovedEvent extends LudoEvent {
  final Move move;
  const MovedEvent(this.move);
}

class CutEvent extends LudoEvent {
  final LudoColor by;
  final LudoColor victim;
  final int token;
  final int lostProgress;
  const CutEvent(this.by, this.victim, this.token, this.lostProgress);
}

class TokenHomeEvent extends LudoEvent {
  final LudoColor color;
  final int token;
  const TokenHomeEvent(this.color, this.token);
}

class ExtraTurnEvent extends LudoEvent {
  final LudoColor color;
  const ExtraTurnEvent(this.color);
}

class PlayerFinishedEvent extends LudoEvent {
  final LudoColor color;
  final int place;
  const PlayerFinishedEvent(this.color, this.place);
}

class TurnEvent extends LudoEvent {
  final LudoColor color;
  const TurnEvent(this.color);
}

class SeatStatusEvent extends LudoEvent {
  final LudoColor color;
  final SeatStatus status;
  const SeatStatusEvent(this.color, this.status);
}

class GameOverEvent extends LudoEvent {
  /// Colours in finishing order (1st place first). In team games both winners come first.
  final List<LudoColor> ranking;

  /// The winning team in 2 vs 2, otherwise null.
  final int? winningTeam;
  const GameOverEvent(this.ranking, this.winningTeam);
}

class IllegalActionException implements Exception {
  final String message;
  IllegalActionException(this.message);
  @override
  String toString() => 'IllegalActionException: $message';
}

class LudoGame {
  final LudoRules rules;

  /// Seats in turn order (always clockwise by colour).
  final List<Seat> seats;

  /// Token progress for each colour in play.
  final Map<LudoColor, List<int>> tokens;

  /// Points per colour (decide the winner only in Timer mode).
  final Map<LudoColor, int> points;

  /// Colours that have brought all their tokens home, in order.
  final List<LudoColor> finished;

  int currentSeat;
  Phase phase;
  int? lastRoll;
  int sixesInRow;
  List<Move> _legal;
  int? winningTeam;
  List<LudoColor>? ranking;

  /// Number of rolls so far (for logs, provably fair nonces and replays).
  int rollCount;

  LudoGame._({
    required this.rules,
    required this.seats,
    required this.tokens,
    required this.points,
    required this.finished,
    required this.currentSeat,
    required this.phase,
    required this.lastRoll,
    required this.sixesInRow,
    required List<Move> legal,
    required this.winningTeam,
    required this.ranking,
    required this.rollCount,
  }) : _legal = legal;

  /// Starts a new game. [seats] may list colours in any order; turns always go clockwise,
  /// starting with [firstColor] (red by default, or the first seated colour after it).
  factory LudoGame.start({required LudoRules rules, required List<Seat> seats, LudoColor firstColor = LudoColor.red}) {
    if (seats.length < 2 || seats.length > 4) throw ArgumentError('Ludo needs 2 to 4 players');
    final colors = seats.map((s) => s.color).toSet();
    if (colors.length != seats.length) throw ArgumentError('Each player needs a different colour');
    final teamGame = seats.any((s) => s.team != null);
    if (teamGame) {
      if (seats.length != 4) throw ArgumentError('Team games need 4 players');
      for (final s in seats) {
        final mate = seats.firstWhere((o) => o.color == s.color.opposite);
        if (s.team == null || mate.team != s.team) throw ArgumentError('Teammates must sit in opposite corners');
      }
      if (seats.where((s) => s.team == seats.first.team).length != 2) {
        throw ArgumentError('Teams must have two players each');
      }
    }
    final ordered = [...seats]..sort((a, b) => a.color.index.compareTo(b.color.index));
    var first = ordered.indexWhere((s) => s.color.index >= firstColor.index);
    if (first < 0) first = 0;
    final start = rules.startOpen ? 0 : baseProgress;
    final game = LudoGame._(
      rules: rules,
      seats: ordered,
      tokens: {for (final s in ordered) s.color: List.filled(rules.tokensPerPlayer, start)},
      points: {for (final s in ordered) s.color: 0},
      finished: [],
      currentSeat: first,
      phase: Phase.awaitingRoll,
      lastRoll: null,
      sixesInRow: 0,
      legal: const [],
      winningTeam: null,
      ranking: null,
      rollCount: 0,
    );
    return game;
  }

  // ---------------------------------------------------------------- queries

  Seat get current => seats[currentSeat];
  LudoColor get currentColor => current.color;
  bool get isTeamGame => seats.first.team != null;
  bool get isOver => phase == Phase.gameOver;

  /// Legal moves for the current roll (empty unless [phase] is [Phase.awaitingMove]).
  List<Move> get legalMoves => List.unmodifiable(_legal);

  Seat seatOf(LudoColor c) => seats.firstWhere((s) => s.color == c);

  bool areTeammates(LudoColor a, LudoColor b) {
    if (a == b) return true;
    final ta = seatOf(a).team;
    return ta != null && ta == seatOf(b).team;
  }

  bool allHome(LudoColor c) => tokens[c]!.every((p) => p == homeProgress);

  /// Whose tokens the current player moves: their own, or their teammate's once their own are
  /// all home and [LudoRules.rollForTeammate] is on.
  LudoColor movingColorFor(Seat s) {
    if (allHome(s.color) && isTeamGame && rules.rollForTeammate) return s.color.opposite;
    return s.color;
  }

  /// Tokens of every colour on main-track square [square].
  List<({LudoColor color, int token})> tokensOnSquare(int square) => [
    for (final e in tokens.entries)
      for (var i = 0; i < e.value.length; i++)
        if (trackSquare(e.key, e.value[i]) == square) (color: e.key, token: i),
  ];

  /// Whether [square] holds a blockade that [mover] may not pass or land on.
  bool _blocks(int square, LudoColor mover) {
    if (!rules.blockades || isSafeSquare(square)) return false;
    final counts = <LudoColor, int>{};
    for (final t in tokensOnSquare(square)) {
      counts[t.color] = (counts[t.color] ?? 0) + 1;
    }
    return counts.entries.any((e) => e.key != mover && e.value >= 2);
  }

  /// The legal move for token [token] of [color] with dice value [dice], or null.
  Move? moveFor(LudoColor color, int token, int dice) {
    final from = tokens[color]![token];
    if (from == homeProgress) return null;
    int to;
    if (from == baseProgress) {
      if (!rules.openOn.contains(dice)) return null;
      to = 0;
    } else {
      to = from + dice;
      if (to > homeProgress) {
        if (rules.exactRollHome) return null;
        to = homeProgress;
      }
    }
    // Blockades: every main-track square passed or landed on must be open to this colour.
    if (rules.blockades) {
      final steps = from == baseProgress ? [0] : [for (var p = from + 1; p <= to && p <= lastTrackProgress; p++) p];
      for (final p in steps) {
        if (_blocks(trackSquare(color, p)!, color)) return null;
      }
    }
    final cuts = <({LudoColor color, int token})>[];
    final landing = trackSquare(color, to);
    if (landing != null && !isSafeSquare(landing)) {
      for (final t in tokensOnSquare(landing)) {
        if (!areTeammates(t.color, color)) cuts.add(t);
      }
    }
    return Move(color: color, token: token, from: from, to: to, cuts: cuts);
  }

  List<Move> _movesFor(LudoColor color, int dice) => [
    for (var i = 0; i < tokens[color]!.length; i++) ?moveFor(color, i, dice),
  ];

  // ---------------------------------------------------------------- actions

  /// The current player rolled [value] (1..6). Returns what happened. When exactly one move is
  /// possible the game still waits for [move], so the app can animate the player's choice; use
  /// [legalMoves] to auto-play it if you want.
  List<LudoEvent> roll(int value) {
    if (phase != Phase.awaitingRoll) throw IllegalActionException('Not waiting for a roll');
    if (value < 1 || value > 6) throw IllegalActionException('Dice must be 1..6');
    rollCount++;
    lastRoll = value;
    final color = currentColor;
    final events = <LudoEvent>[];
    sixesInRow = value == 6 ? sixesInRow + 1 : 0;
    if (value == 6 && sixesInRow >= 3 && rules.threeSixesLoseTurn) {
      events
        ..add(RolledEvent(color, value, const []))
        ..add(ThreeSixesEvent(color));
      _nextTurn(events);
      return events;
    }
    _legal = _movesFor(movingColorFor(current), value);
    events.add(RolledEvent(color, value, List.unmodifiable(_legal)));
    if (_legal.isEmpty) {
      events.add(NoMovesEvent(color));
      _nextTurn(events);
    } else {
      phase = Phase.awaitingMove;
    }
    return events;
  }

  /// The current player moves token [token]. Throws if that is not a legal move.
  List<LudoEvent> move(int token) {
    if (phase != Phase.awaitingMove) throw IllegalActionException('Not waiting for a move');
    final m = _legal.where((m) => m.token == token).firstOrNull;
    if (m == null) throw IllegalActionException('Token $token cannot move ${lastRoll ?? 0}');
    return _apply(m);
  }

  List<LudoEvent> _apply(Move m) {
    final events = <LudoEvent>[MovedEvent(m)];
    final seat = current;
    tokens[m.color]![m.token] = m.to;
    // Points go to the player who rolled (in 2 vs 2 that can be the teammate's token).
    final steps = m.from == baseProgress ? 0 : m.to - m.from;
    points[seat.color] = points[seat.color]! + steps * rules.scoring.perStep;
    for (final c in m.cuts) {
      final lost = tokens[c.color]![c.token];
      tokens[c.color]![c.token] = baseProgress;
      points[c.color] = points[c.color]! - lost * rules.scoring.perStep;
      points[seat.color] = points[seat.color]! + rules.scoring.cutBonus;
      events.add(CutEvent(seat.color, c.color, c.token, lost));
    }
    if (m.reachesHome) {
      points[seat.color] = points[seat.color]! + rules.scoring.homeBonus;
      events.add(TokenHomeEvent(m.color, m.token));
    }
    _legal = const [];

    // Did someone just finish?
    if (m.reachesHome && allHome(m.color) && !finished.contains(m.color)) {
      finished.add(m.color);
      events.add(PlayerFinishedEvent(m.color, finished.length));
    }
    if (_checkGameOver(events)) return events;

    final extra =
        (lastRoll == 6 && rules.extraTurnOnSix) ||
        (m.cuts.isNotEmpty && rules.extraTurnOnCut) ||
        (m.reachesHome && rules.extraTurnOnHome);
    if (extra && !_seatDone(seat)) {
      phase = Phase.awaitingRoll;
      // A six keeps counting towards "three sixes"; a bonus from a cut or home starts fresh.
      if (lastRoll != 6) sixesInRow = 0;
      events.add(ExtraTurnEvent(seat.color));
      events.add(TurnEvent(seat.color));
    } else {
      _nextTurn(events);
    }
    return events;
  }

  /// A seat takes no more turns once it has nothing left to move.
  bool _seatDone(Seat s) {
    if (!allHome(s.color)) return false;
    if (isTeamGame && rules.rollForTeammate) return allHome(s.color.opposite);
    return true;
  }

  bool _checkGameOver(List<LudoEvent> events) {
    if (isTeamGame) {
      for (final team in [0, 1]) {
        final members = seats.where((s) => s.team == team).map((s) => s.color).toList();
        if (members.every(allHome)) {
          winningTeam = team;
          final losers = seats.where((s) => s.team != team).map((s) => s.color).toList()
            ..sort((a, b) => _progressOf(b).compareTo(_progressOf(a)));
          final winners = [...members]..sort((a, b) => finished.indexOf(a).compareTo(finished.indexOf(b)));
          _endGame([...winners, ...losers], events);
          return true;
        }
      }
      return false;
    }
    final remaining = seats.where((s) => !finished.contains(s.color)).toList();
    if ((finished.isNotEmpty && rules.endCondition == EndCondition.firstFinisher) || remaining.length <= 1) {
      final rest = remaining.map((s) => s.color).toList()..sort((a, b) => _progressOf(b).compareTo(_progressOf(a)));
      _endGame([...finished, ...rest], events);
      return true;
    }
    return false;
  }

  int _progressOf(LudoColor c) => tokens[c]!.fold(0, (sum, p) => sum + (p < 0 ? 0 : p));

  void _endGame(List<LudoColor> order, List<LudoEvent> events) {
    phase = Phase.gameOver;
    ranking = order;
    _legal = const [];
    events.add(GameOverEvent(order, winningTeam));
  }

  void _nextTurn(List<LudoEvent> events) {
    sixesInRow = 0;
    _legal = const [];
    for (var i = 1; i <= seats.length; i++) {
      final idx = (currentSeat + i) % seats.length;
      if (!_seatDone(seats[idx])) {
        currentSeat = idx;
        phase = Phase.awaitingRoll;
        events.add(TurnEvent(seats[idx].color));
        return;
      }
    }
    // Nobody can move: end the game with the current standings.
    _endGame([...finished, ...seats.map((s) => s.color).where((c) => !finished.contains(c))], events);
  }

  // ---------------------------------------------------------------- timers and leaving

  /// The current player ran out of time. Counts a missed turn and updates their status
  /// ([SeatStatus.auto] after [LudoRules.autoAfterMissed], [SeatStatus.left] after
  /// [LudoRules.kickAfterMissed]). The caller then plays the turn for them (auto roll and the
  /// bot's move).
  List<LudoEvent> recordMissedTurn() {
    final s = current;
    s.missedTurns++;
    final events = <LudoEvent>[];
    final newStatus = s.missedTurns >= rules.kickAfterMissed
        ? SeatStatus.left
        : s.missedTurns >= rules.autoAfterMissed
        ? SeatStatus.auto
        : s.status;
    if (newStatus != s.status) {
      s.status = newStatus;
      events.add(SeatStatusEvent(s.color, newStatus));
    }
    return events;
  }

  /// A player in [SeatStatus.auto] acted again: they are back in control and their count resets.
  List<LudoEvent> markActive(LudoColor color) {
    final s = seatOf(color);
    if (s.status == SeatStatus.left) return const [];
    s.missedTurns = 0;
    if (s.status == SeatStatus.auto) {
      s.status = SeatStatus.active;
      return [SeatStatusEvent(color, SeatStatus.active)];
    }
    return const [];
  }

  /// Timer mode: time is up. The most points wins (teams add their two players' points).
  List<LudoEvent> endByTime() {
    if (isOver) return const [];
    final events = <LudoEvent>[];
    int score(LudoColor c) => points[c]!;
    if (isTeamGame) {
      int teamScore(int t) => seats.where((s) => s.team == t).fold(0, (sum, s) => sum + score(s.color));
      final t0 = teamScore(0), t1 = teamScore(1);
      winningTeam = t0 == t1 ? null : (t0 > t1 ? 0 : 1);
      final order = [...seats.map((s) => s.color)]
        ..sort((a, b) {
          final ta = teamScore(seatOf(a).team!), tb = teamScore(seatOf(b).team!);
          return ta != tb ? tb.compareTo(ta) : score(b).compareTo(score(a));
        });
      _endGame(order, events);
    } else {
      final order = [...seats.map((s) => s.color)]..sort((a, b) => score(b).compareTo(score(a)));
      _endGame(order, events);
    }
    return events;
  }

  // ---------------------------------------------------------------- saving

  Map<String, Object?> toJson() => {
    'rules': rules.toJson(),
    'seats': [for (final s in seats) s.toJson()],
    'tokens': {
      for (final e in tokens.entries) e.key.name: [...e.value],
    }, // copies: a snapshot must not change later
    'points': {for (final e in points.entries) e.key.name: e.value},
    'finished': [for (final c in finished) c.name],
    'currentSeat': currentSeat,
    'phase': phase.name,
    'lastRoll': lastRoll,
    'sixesInRow': sixesInRow,
    'winningTeam': winningTeam,
    'ranking': ranking?.map((c) => c.name).toList(),
    'rollCount': rollCount,
  };

  factory LudoGame.fromJson(Map<String, Object?> j) {
    final rules = LudoRules.fromJson((j['rules'] as Map).cast<String, Object?>());
    final game = LudoGame._(
      rules: rules,
      seats: [for (final s in j['seats'] as List) Seat.fromJson((s as Map).cast<String, Object?>())],
      tokens: {
        for (final e in (j['tokens'] as Map).entries)
          LudoColor.values.byName(e.key as String): [for (final v in e.value as List) v as int],
      },
      points: {for (final e in (j['points'] as Map).entries) LudoColor.values.byName(e.key as String): e.value as int},
      finished: [for (final c in j['finished'] as List) LudoColor.values.byName(c as String)],
      currentSeat: j['currentSeat'] as int,
      phase: Phase.values.byName(j['phase'] as String),
      lastRoll: j['lastRoll'] as int?,
      sixesInRow: j['sixesInRow'] as int? ?? 0,
      legal: const [],
      winningTeam: j['winningTeam'] as int?,
      ranking: (j['ranking'] as List?)?.map((c) => LudoColor.values.byName(c as String)).toList(),
      rollCount: j['rollCount'] as int? ?? 0,
    );
    // Legal moves are derived, not stored: recompute them after loading.
    if (game.phase == Phase.awaitingMove && game.lastRoll != null) {
      game._legal = game._movesFor(game.movingColorFor(game.current), game.lastRoll!);
    }
    return game;
  }
}
