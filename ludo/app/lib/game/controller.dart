import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:ludo_core/ludo_core.dart';

/// Who plays a seat on this device.
enum PlayerKind { human, bot }

class PlayerSetup {
  final LudoColor color;
  final String name;
  final PlayerKind kind;
  final BotLevel level;
  final int? team;

  const PlayerSetup({
    required this.color,
    required this.name,
    required this.kind,
    this.level = BotLevel.medium,
    this.team,
  });
}

/// Everything needed to start (and rematch) an offline game.
class MatchSetup {
  final LudoRules rules;
  final List<PlayerSetup> players;

  const MatchSetup({required this.rules, required this.players});

  /// True when more than one person shares the phone (Pass & Play): the app then says whose turn it is.
  bool get passAndPlay => players.where((p) => p.kind == PlayerKind.human).length > 1;
}

/// The board implements this so the controller can wait for animations to finish.
/// Every method must complete, even when the widget is gone (the controller awaits them).
abstract class GameAnimator {
  Future<void> rollDice(LudoColor color, int value);
  Future<void> moveToken(Move move);
  Future<void> sendToBase(LudoColor color, int token, int fromProgress);
}

/// Something short to show on screen ("Three 6s!", "Red cut Blue!").
sealed class GameMessage {
  const GameMessage();
}

class NoMovesMessage extends GameMessage {
  const NoMovesMessage();
}

class ThreeSixesMessage extends GameMessage {
  const ThreeSixesMessage();
}

class CutMessage extends GameMessage {
  final LudoColor by, victim;
  const CutMessage(this.by, this.victim);
}

class HomeMessage extends GameMessage {
  const HomeMessage();
}

/// Runs an offline game: asks the engine, rolls secure dice, plays bots, waits for animations,
/// and runs the turn timer and Timer mode clock.
///
/// In online games (Phase 2) this class is replaced by one that sends "roll" and "move token"
/// to the server and plays back the server's events; the board and widgets stay the same.
class GameController extends ChangeNotifier {
  final MatchSetup setup;
  final LudoGame game;
  final DiceSource dice;

  /// Pauses before a bot acts, so people can follow what happens.
  final Duration botDelay;

  /// Move by itself when only one token can move (a player setting).
  bool autoMoveSingle;

  GameAnimator? animator;
  GameMessage? message;
  int _messageId = 0;

  bool _busy = false;
  bool _paused = false;
  bool _disposed = false;
  Timer? _turnTimer;
  Timer? _clock;
  int turnSecondsLeft = 0;
  int? timeLeftSeconds;
  bool _timeUp = false;

  final Map<LudoColor, LudoBot> _bots;

  GameController(
    this.setup, {
    DiceSource? dice,
    this.botDelay = const Duration(milliseconds: 650),
    this.autoMoveSingle = true,
  }) : dice = dice ?? SecureDice(),
       game = LudoGame.start(
         rules: setup.rules,
         seats: [for (final p in setup.players) Seat(color: p.color, name: p.name, team: p.team)],
       ),
       _bots = {
         for (final p in setup.players)
           // People who time out are played by a medium bot, like a stand-in.
           p.color: LudoBot(p.kind == PlayerKind.bot ? p.level : BotLevel.medium),
       } {
    timeLeftSeconds = setup.rules.timeLimit?.inSeconds;
  }

  PlayerSetup playerOf(LudoColor c) => setup.players.firstWhere((p) => p.color == c);

  /// The person on this phone decides this turn (not a bot, not timed out).
  bool get humanTurn =>
      !game.isOver && playerOf(game.currentColor).kind == PlayerKind.human && game.current.status == SeatStatus.active;

  bool get canRoll => humanTurn && !_busy && !_paused && game.phase == Phase.awaitingRoll;
  bool get canMove => humanTurn && !_busy && !_paused && game.phase == Phase.awaitingMove;
  bool get paused => _paused;
  bool get busy => _busy;

  /// Tokens that can be tapped right now (they pulse on the board).
  Set<(LudoColor, int)> get movable => canMove ? {for (final m in game.legalMoves) (m.color, m.token)} : const {};

  void start() {
    if (timeLeftSeconds != null) {
      _clock = Timer.periodic(const Duration(seconds: 1), (_) => _tickClock());
    }
    _step();
  }

  void pause() {
    _paused = true;
    _turnTimer?.cancel();
    _notify();
  }

  void resume() {
    if (!_paused) return;
    _paused = false;
    _notify();
    _step();
  }

  /// The player tapped "I'm back" after being set to Auto.
  void takeBackControl(LudoColor color) {
    game.markActive(color);
    _notify();
    _step();
  }

  Future<void> tapDice() async {
    if (!canRoll) return;
    _turnTimer?.cancel();
    game.markActive(game.currentColor);
    await _roll();
  }

  Future<void> tapToken(LudoColor color, int token) async {
    if (!canMove) return;
    final m = game.legalMoves.where((m) => m.color == color && m.token == token).firstOrNull;
    if (m == null) return;
    _turnTimer?.cancel();
    game.markActive(game.currentColor);
    await _move(m.token);
  }

  /// Decides what happens next: wait for a person, or let a bot act.
  void _step() {
    if (_disposed || _paused || _busy) return;
    if (_timeUp) {
      _finishByTime();
      return;
    }
    if (game.isOver) {
      _stopClocks();
      _notify();
      return;
    }
    if (humanTurn) {
      // A person's turn. Only one move possible and the setting is on: play it for them.
      if (game.phase == Phase.awaitingMove && autoMoveSingle && game.legalMoves.length == 1) {
        _busy = true;
        Future<void>.delayed(const Duration(milliseconds: 250), () {
          _busy = false;
          if (!_disposed && !_paused && game.phase == Phase.awaitingMove) _move(game.legalMoves.single.token);
        });
        return;
      }
      _startTurnTimer();
      _notify();
      return;
    }
    // A bot, or a person who timed out (Auto) or left.
    _busy = true;
    _notify();
    Future<void>.delayed(botDelay, () async {
      _busy = false;
      if (_disposed || _paused) return;
      await _autoAct();
    });
  }

  Future<void> _autoAct() async {
    if (game.phase == Phase.awaitingRoll) {
      await _roll();
    } else if (game.phase == Phase.awaitingMove) {
      await _move(_bots[game.currentColor]!.choose(game).token);
    }
  }

  void _startTurnTimer() {
    _turnTimer?.cancel();
    final secs = game.rules.turnSeconds;
    if (secs <= 0) return;
    turnSecondsLeft = secs;
    _turnTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_busy || _paused) return;
      turnSecondsLeft--;
      if (turnSecondsLeft <= 0) {
        t.cancel();
        game.recordMissedTurn();
        // Play this one turn for them; after too many misses the seat stays on Auto.
        _autoAct();
      }
      _notify();
    });
  }

  Future<void> _roll() async {
    _busy = true;
    // The last message was about the previous roll; don't leave it over the next player's dice.
    message = null;
    _messageId++;
    _notify();
    final color = game.currentColor;
    // The value comes from a cryptographically secure generator (online: from the server).
    final value = dice.roll();
    await animator?.rollDice(color, value);
    if (_disposed) return;
    final events = game.roll(value);
    if (events.any((e) => e is ThreeSixesEvent)) {
      _show(const ThreeSixesMessage());
    } else if (events.any((e) => e is NoMovesEvent)) {
      _show(const NoMovesMessage());
    }
    _busy = false;
    _notify();
    if (game.phase != Phase.awaitingMove) {
      // Give people a moment to see the dice before the turn passes.
      await Future<void>.delayed(const Duration(milliseconds: 450));
    }
    _step();
  }

  Future<void> _move(int token) async {
    _busy = true;
    final m = game.legalMoves.firstWhere((l) => l.token == token);
    final events = game.move(token);
    // Start the animation before telling listeners, so the board does not jump the token
    // (and any cut tokens) straight to where the engine now has them.
    final hop = animator?.moveToken(m);
    _notify();
    await hop;
    for (final e in events.whereType<CutEvent>()) {
      if (_disposed) return;
      _show(CutMessage(e.by, e.victim));
      await animator?.sendToBase(e.victim, e.token, e.lostProgress);
    }
    if (events.any((e) => e is TokenHomeEvent)) _show(const HomeMessage());
    _busy = false;
    _step();
  }

  void _tickClock() {
    if (_paused || game.isOver) return;
    final t = timeLeftSeconds! - 1;
    timeLeftSeconds = t < 0 ? 0 : t;
    if (timeLeftSeconds == 0) {
      _timeUp = true;
      if (!_busy) _finishByTime();
    }
    _notify();
  }

  void _finishByTime() {
    game.endByTime();
    _stopClocks();
    _notify();
  }

  void _stopClocks() {
    _turnTimer?.cancel();
    _clock?.cancel();
  }

  void _show(GameMessage m) {
    message = m;
    final id = ++_messageId;
    _notify();
    Future<void>.delayed(const Duration(milliseconds: 1400), () {
      if (_messageId == id && !_disposed) {
        message = null;
        _notify();
      }
    });
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _stopClocks();
    super.dispose();
  }
}
