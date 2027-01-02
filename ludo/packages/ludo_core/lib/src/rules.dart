/// Rules the room host can change. Every rule here is applied by [LudoGame]; nothing in the
/// app may bend them, and the online server (Phase 2) applies the same rules.
library;

/// How a free-for-all game ends.
enum EndCondition {
  /// The game ends as soon as one player has all tokens home (usual for 1 vs 1).
  firstFinisher,

  /// Play on until every place is decided (usual for 3 and 4 players).
  allRanked,
}

/// Points for Timer mode. In other modes points are still counted but do not decide the winner.
class Scoring {
  /// Points for every square a token moves forward.
  final int perStep;

  /// Bonus for cutting an opponent token. The cut token's owner also loses the points it had
  /// earned by moving that token (its progress).
  final int cutBonus;

  /// Bonus for bringing a token home.
  final int homeBonus;

  const Scoring({this.perStep = 1, this.cutBonus = 20, this.homeBonus = 20});

  Map<String, Object?> toJson() => {'perStep': perStep, 'cutBonus': cutBonus, 'homeBonus': homeBonus};

  factory Scoring.fromJson(Map<String, Object?> j) => Scoring(
    perStep: j['perStep'] as int? ?? 1,
    cutBonus: j['cutBonus'] as int? ?? 20,
    homeBonus: j['homeBonus'] as int? ?? 20,
  );
}

class LudoRules {
  /// Dice values that bring a token out of the base. Standard: {6}. Option: {1, 6}.
  final Set<int> openOn;

  /// Tokens per player: 4 normally, 2 in Quick Ludo.
  final int tokensPerPlayer;

  /// Quick Ludo: tokens start on their start square instead of in the base.
  final bool startOpen;

  final bool extraTurnOnSix;
  final bool extraTurnOnCut;
  final bool extraTurnOnHome;

  /// A third six in a row loses the turn (the third six is not played).
  final bool threeSixesLoseTurn;

  /// Two or more tokens of one colour on a normal square form a blockade that other colours
  /// cannot pass or land on. Teammates are blocked too. Safe squares never form blockades.
  final bool blockades;

  /// A token needs the exact number to reach home. When off, a bigger roll still takes it home.
  final bool exactRollHome;

  /// 2 vs 2: after your own tokens are all home, you roll and move for your teammate.
  final bool rollForTeammate;

  final EndCondition endCondition;

  /// Timer mode: the game length. Null means no time limit. The clock itself runs in the
  /// controller (or server); when it runs out the controller calls [LudoGame.endByTime].
  final Duration? timeLimit;

  final Scoring scoring;

  /// Seconds a player gets for each roll or move. The controller (or server) enforces it.
  final int turnSeconds;

  /// Missed turns before the game plays automatically for that player ("Auto").
  final int autoAfterMissed;

  /// Missed turns before the player is removed; a bot keeps playing their tokens.
  final int kickAfterMissed;

  const LudoRules({
    this.openOn = const {6},
    this.tokensPerPlayer = 4,
    this.startOpen = false,
    this.extraTurnOnSix = true,
    this.extraTurnOnCut = true,
    this.extraTurnOnHome = true,
    this.threeSixesLoseTurn = true,
    this.blockades = false,
    this.exactRollHome = true,
    this.rollForTeammate = false,
    this.endCondition = EndCondition.allRanked,
    this.timeLimit,
    this.scoring = const Scoring(),
    this.turnSeconds = 15,
    this.autoAfterMissed = 3,
    this.kickAfterMissed = 5,
  }) : assert(tokensPerPlayer >= 1 && tokensPerPlayer <= 4);

  /// Classic free-for-all for 3 or 4 players.
  static const classic = LudoRules();

  /// 1 vs 1: the first player home wins.
  static const oneVsOne = LudoRules(endCondition: EndCondition.firstFinisher);

  /// 2 vs 2 teams (the winner is always the first team with all 8 tokens home).
  static const teams = LudoRules(rollForTeammate: true);

  /// Quick Ludo: 2 tokens each that start on the board, about 5 minutes.
  static const quick = LudoRules(tokensPerPlayer: 2, startOpen: true, endCondition: EndCondition.firstFinisher);

  /// Timer mode: most points after 10 minutes wins.
  static const timer = LudoRules(timeLimit: Duration(minutes: 10), openOn: {1, 6});

  LudoRules copyWith({
    Set<int>? openOn,
    int? tokensPerPlayer,
    bool? startOpen,
    bool? extraTurnOnSix,
    bool? extraTurnOnCut,
    bool? extraTurnOnHome,
    bool? threeSixesLoseTurn,
    bool? blockades,
    bool? exactRollHome,
    bool? rollForTeammate,
    EndCondition? endCondition,
    Duration? timeLimit,
    bool clearTimeLimit = false,
    Scoring? scoring,
    int? turnSeconds,
    int? autoAfterMissed,
    int? kickAfterMissed,
  }) => LudoRules(
    openOn: openOn ?? this.openOn,
    tokensPerPlayer: tokensPerPlayer ?? this.tokensPerPlayer,
    startOpen: startOpen ?? this.startOpen,
    extraTurnOnSix: extraTurnOnSix ?? this.extraTurnOnSix,
    extraTurnOnCut: extraTurnOnCut ?? this.extraTurnOnCut,
    extraTurnOnHome: extraTurnOnHome ?? this.extraTurnOnHome,
    threeSixesLoseTurn: threeSixesLoseTurn ?? this.threeSixesLoseTurn,
    blockades: blockades ?? this.blockades,
    exactRollHome: exactRollHome ?? this.exactRollHome,
    rollForTeammate: rollForTeammate ?? this.rollForTeammate,
    endCondition: endCondition ?? this.endCondition,
    timeLimit: clearTimeLimit ? null : (timeLimit ?? this.timeLimit),
    scoring: scoring ?? this.scoring,
    turnSeconds: turnSeconds ?? this.turnSeconds,
    autoAfterMissed: autoAfterMissed ?? this.autoAfterMissed,
    kickAfterMissed: kickAfterMissed ?? this.kickAfterMissed,
  );

  Map<String, Object?> toJson() => {
    'openOn': (openOn.toList()..sort()),
    'tokensPerPlayer': tokensPerPlayer,
    'startOpen': startOpen,
    'extraTurnOnSix': extraTurnOnSix,
    'extraTurnOnCut': extraTurnOnCut,
    'extraTurnOnHome': extraTurnOnHome,
    'threeSixesLoseTurn': threeSixesLoseTurn,
    'blockades': blockades,
    'exactRollHome': exactRollHome,
    'rollForTeammate': rollForTeammate,
    'endCondition': endCondition.name,
    'timeLimitSeconds': timeLimit?.inSeconds,
    'scoring': scoring.toJson(),
    'turnSeconds': turnSeconds,
    'autoAfterMissed': autoAfterMissed,
    'kickAfterMissed': kickAfterMissed,
  };

  factory LudoRules.fromJson(Map<String, Object?> j) => LudoRules(
    openOn: {
      for (final v in (j['openOn'] as List? ?? const [6])) v as int,
    },
    tokensPerPlayer: j['tokensPerPlayer'] as int? ?? 4,
    startOpen: j['startOpen'] as bool? ?? false,
    extraTurnOnSix: j['extraTurnOnSix'] as bool? ?? true,
    extraTurnOnCut: j['extraTurnOnCut'] as bool? ?? true,
    extraTurnOnHome: j['extraTurnOnHome'] as bool? ?? true,
    threeSixesLoseTurn: j['threeSixesLoseTurn'] as bool? ?? true,
    blockades: j['blockades'] as bool? ?? false,
    exactRollHome: j['exactRollHome'] as bool? ?? true,
    rollForTeammate: j['rollForTeammate'] as bool? ?? false,
    endCondition: EndCondition.values.byName(j['endCondition'] as String? ?? 'allRanked'),
    timeLimit: j['timeLimitSeconds'] == null ? null : Duration(seconds: j['timeLimitSeconds'] as int),
    scoring: j['scoring'] == null ? const Scoring() : Scoring.fromJson((j['scoring'] as Map).cast<String, Object?>()),
    turnSeconds: j['turnSeconds'] as int? ?? 15,
    autoAfterMissed: j['autoAfterMissed'] as int? ?? 3,
    kickAfterMissed: j['kickAfterMissed'] as int? ?? 5,
  );
}
