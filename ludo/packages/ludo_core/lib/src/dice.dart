/// Dice. The rules engine never rolls: whoever runs the game rolls here and passes the value
/// to [LudoGame.roll]. Online (Phase 2) only the server rolls; the app never does.
library;

import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';

abstract interface class DiceSource {
  int roll();
}

/// Cryptographically secure dice (the operating system's secure random generator).
class SecureDice implements DiceSource {
  final Random _rng = Random.secure();

  @override
  int roll() => _rng.nextInt(6) + 1;
}

/// Fixed rolls, for tests and replays.
class ScriptedDice implements DiceSource {
  final List<int> values;
  int _i = 0;
  ScriptedDice(this.values);

  @override
  int roll() {
    if (_i >= values.length) throw StateError('ScriptedDice ran out of values');
    return values[_i++];
  }
}

/// Provably fair dice.
///
/// 1. Before the game the server picks a secret [serverSeed] and publishes
///    `commitment = SHA-256(serverSeed)`.
/// 2. Each roll n (1, 2, 3, ...) is taken from `HMAC-SHA256(key: serverSeed, "clientSeed:n")`:
///    bytes are read in order and the first byte below 252 gives `byte % 6 + 1` (252 is a
///    multiple of 6, so every face is exactly as likely).
/// 3. After the game the server reveals [serverSeed]; anyone can check it matches the commitment
///    and recompute every roll with [ProvablyFairDice.verify].
///
/// [clientSeed] mixes in a value from the players (for example all their join tokens), so the
/// server cannot pick a seed that favours someone after seeing who joined.
class ProvablyFairDice implements DiceSource {
  final List<int> serverSeed;
  final String clientSeed;
  int nonce;

  ProvablyFairDice({required this.serverSeed, required this.clientSeed, this.nonce = 0});

  /// A new random 32-byte server seed.
  factory ProvablyFairDice.fresh(String clientSeed) {
    final rng = Random.secure();
    return ProvablyFairDice(serverSeed: [for (var i = 0; i < 32; i++) rng.nextInt(256)], clientSeed: clientSeed);
  }

  /// Published before the game.
  String get commitment => sha256.convert(serverSeed).toString();

  /// Revealed after the game.
  String get serverSeedHex => _hex(serverSeed);

  @override
  int roll() => rollAt(serverSeed, clientSeed, ++nonce);

  static int rollAt(List<int> serverSeed, String clientSeed, int nonce) {
    var block = 0;
    while (true) {
      final msg = utf8.encode(block == 0 ? '$clientSeed:$nonce' : '$clientSeed:$nonce:$block');
      final bytes = Hmac(sha256, serverSeed).convert(msg).bytes;
      for (final b in bytes) {
        if (b < 252) return b % 6 + 1;
      }
      block++; // all 32 bytes were >= 252: practically never happens, but stay unbiased
    }
  }

  /// Checks a finished game: the revealed seed matches the commitment and gives these rolls.
  static bool verify({
    required String commitment,
    required String serverSeedHex,
    required String clientSeed,
    required List<int> rolls,
  }) {
    final seed = _unhex(serverSeedHex);
    if (seed == null || sha256.convert(seed).toString() != commitment.toLowerCase()) return false;
    for (var i = 0; i < rolls.length; i++) {
      if (rollAt(seed, clientSeed, i + 1) != rolls[i]) return false;
    }
    return true;
  }

  static String _hex(List<int> b) => b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();

  static Uint8List? _unhex(String s) {
    if (s.length.isOdd) return null;
    final out = Uint8List(s.length ~/ 2);
    for (var i = 0; i < out.length; i++) {
      final v = int.tryParse(s.substring(i * 2, i * 2 + 2), radix: 16);
      if (v == null) return null;
      out[i] = v;
    }
    return out;
  }
}
