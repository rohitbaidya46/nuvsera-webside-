using System;
using System.Collections.Generic;

namespace FlipDash.Core
{
    /// <summary>
    /// Builds the endless track row by row from a seed. The same seed and tuning always give the
    /// same track, so the server can rebuild a submitted run.
    ///
    /// Rules that keep every row fair:
    /// <list type="bullet">
    /// <item>Outside forced rows, at least one lane of the Real World is passable, so you are never forced
    ///   to spend flip energy.</item>
    /// <item>In a two-world row, a lane that is closed in the Real World is open in the Mirror World: the
    ///   Mirror is a shortcut.</item>
    /// <item>At least one Mirror lane is always passable, so a player in the Mirror is never trapped
    ///   (except in a Void row, which says "flip back now").</item>
    /// <item>Trains end at least BlockClearance metres before the next row, so two lane changes always fit.</item>
    /// <item>Rows that force the Mirror World are at least MinForcedMirrorSpacing apart, so a player who
    ///   waits in the Real World always has the energy to flip.</item>
    /// </list>
    /// </summary>
    public sealed class TrackGenerator
    {
        private readonly Rng _rng;
        private readonly Tuning _t;
        private float _nextRowZ;
        private float _lastForcedMirrorZ = float.NegativeInfinity;
        private float _lastVoidZ = float.NegativeInfinity;
        private int _nextId;
        private float _prevRowEnd;

        public readonly List<TrackRow> Rows = new List<TrackRow>();
        public readonly List<Obstacle> Obstacles = new List<Obstacle>();
        public readonly List<Pickup> Pickups = new List<Pickup>();

        public TrackGenerator(uint seed, Tuning tuning)
        {
            _rng = new Rng(seed);
            _t = tuning;
            _nextRowZ = tuning.SafeStart;
        }

        /// <summary>The track exists up to here.</summary>
        public float GeneratedTo => _nextRowZ;

        public void EnsureGenerated(float z)
        {
            while (_nextRowZ < z) GenerateRow();
        }

        /// <summary>Forgets everything that ends before z, so long runs use constant memory.</summary>
        public void DiscardBefore(float z)
        {
            Rows.RemoveAll(r => r.End < z);
            Obstacles.RemoveAll(o => o.End < z);
            Pickups.RemoveAll(p => p.Z < z);
        }

        private void GenerateRow()
        {
            float z = _nextRowZ;
            float d = Math.Min(1f, z / _t.FullDifficultyDistance);
            float spacing = Lerp(_t.RowSpacingEasy, _t.RowSpacingHard, d) + _rng.Range(0f, _t.RowSpacingJitter);
            var row = new TrackRow(_t.LaneCount) { Z = z };

            bool flipsAllowed = z >= _t.FirstFlipZ;
            if (flipsAllowed && z - _lastForcedMirrorZ >= _t.MinForcedMirrorSpacing && _rng.Chance(0.10f + 0.10f * d))
            {
                BuildGate(row);
                EmitEnergyOrbs(z);
                _lastForcedMirrorZ = z;
            }
            else if (flipsAllowed && z - _lastVoidZ >= _t.MinVoidSpacing && _rng.Chance(0.08f + 0.08f * d))
            {
                BuildVoid(row);
                _lastVoidZ = z;
            }
            else if (flipsAllowed && _rng.Chance(0.35f + 0.35f * d))
            {
                BuildSplit(row, d);
            }
            else
            {
                BuildSimple(row, d);
            }

            float blockLength = Math.Min(_t.MaxBlockLength, Math.Max(_t.MinBlockLength, spacing - _t.BlockClearance));
            blockLength = _rng.Range(_t.MinBlockLength, Math.Max(_t.MinBlockLength, blockLength));
            EmitObstacles(row, blockLength);
            EmitPickups(row, spacing);
            Rows.Add(row);
            _prevRowEnd = row.End;
            _nextRowZ = z + spacing;
        }

        /// <summary>Real World closed across all lanes; the Mirror World is one wide light bridge.</summary>
        private void BuildGate(TrackRow row)
        {
            for (int i = 0; i < _t.LaneCount; i++)
            {
                row.Real[i] = Cell.Wall;
                row.Mirror[i] = Cell.Open;
            }
        }

        /// <summary>
        /// One orb in every lane before a gate, after the previous row's trains. Whatever the player spent
        /// in the Mirror before, the gate can always be flipped through.
        /// </summary>
        private void EmitEnergyOrbs(float gateZ)
        {
            float z = Math.Max(_prevRowEnd + 2f, gateZ - _t.EnergyOrbLead);
            for (int lane = 0; lane < _t.LaneCount; lane++)
                Pickups.Add(new Pickup { Id = _nextId++, Kind = PickupKind.EnergyOrb, World = World.Real, Lane = lane, Z = z, Y = 0.8f });
        }

        /// <summary>The Mirror platforms stop across all lanes; the Real World is open.</summary>
        private void BuildVoid(TrackRow row)
        {
            for (int i = 0; i < _t.LaneCount; i++)
            {
                row.Mirror[i] = Cell.Void;
                row.Real[i] = _rng.Chance(0.3f) ? RandomSmall() : Cell.Open;
            }
            // Keep at least one fully open Real lane.
            row.Real[_rng.Range(0, _t.LaneCount)] = Cell.Open;
        }

        /// <summary>The core two-world row: what blocks one world is open in the other.</summary>
        private void BuildSplit(TrackRow row, float d)
        {
            int n = _t.LaneCount;
            int blocked = _rng.Chance(0.35f + 0.4f * d) ? 2 : 1;
            var lanes = Shuffled(n);
            for (int i = 0; i < n; i++) row.Real[i] = Cell.Open;
            for (int k = 0; k < blocked; k++)
            {
                int lane = lanes[k];
                row.Real[lane] = _rng.Chance(0.55f) ? Cell.Block : RandomSmall();
            }

            for (int i = 0; i < n; i++)
            {
                bool realOpen = row.Real[i] == Cell.Open;
                if (realOpen)
                    row.Mirror[i] = _rng.Chance(0.6f) ? Cell.Block : (_rng.Chance(0.3f) ? Cell.Gap : Cell.Open);
                else
                    row.Mirror[i] = _rng.Chance(0.75f) ? Cell.Open : Cell.Gap;
            }

            // The shortcut: the first Real-blocked lane is open in the Mirror.
            row.Mirror[lanes[0]] = Cell.Open;
        }

        /// <summary>One or two ordinary obstacles; the Mirror copies the layout with its own obstacles.</summary>
        private void BuildSimple(TrackRow row, float d)
        {
            int n = _t.LaneCount;
            for (int i = 0; i < n; i++)
            {
                row.Real[i] = Cell.Open;
                row.Mirror[i] = Cell.Open;
            }
            var lanes = Shuffled(n);
            int count = _rng.Chance(0.25f + 0.5f * d) ? 2 : 1;
            for (int k = 0; k < count; k++)
            {
                int lane = lanes[k];
                row.Real[lane] = _rng.Chance(0.4f) ? Cell.Block : RandomSmall();
                row.Mirror[lane] = row.Real[lane] == Cell.Block ? Cell.Block : (_rng.Chance(0.5f) ? Cell.Gap : RandomSmall());
            }
        }

        private Cell RandomSmall() => _rng.Chance(0.5f) ? Cell.Jump : Cell.Slide;

        private void EmitObstacles(TrackRow row, float blockLength)
        {
            float end = row.Z;
            for (int w = 0; w < 2; w++)
            {
                var world = (World)w;
                var cells = row.Of(world);
                if (cells[0] == Cell.Wall || cells[0] == Cell.Void)
                {
                    bool wall = cells[0] == Cell.Wall;
                    float len = wall ? _t.WallLength : _t.VoidLength;
                    Add(new Obstacle { Kind = wall ? ObstacleKind.Wall : ObstacleKind.Gap, World = world, Lane = -1, Z = row.Z, Length = len });
                    end = Math.Max(end, row.Z + len);
                    continue;
                }
                for (int lane = 0; lane < cells.Length; lane++)
                {
                    ObstacleKind kind;
                    float len;
                    switch (cells[lane])
                    {
                        case Cell.Jump: kind = ObstacleKind.Barrier; len = _t.SmallObstacleLength; break;
                        case Cell.Slide: kind = ObstacleKind.Bar; len = _t.SmallObstacleLength; break;
                        case Cell.Block: kind = ObstacleKind.Block; len = blockLength; break;
                        case Cell.Gap: kind = ObstacleKind.Gap; len = _t.LaneGapLength; break;
                        default: continue;
                    }
                    Add(new Obstacle { Kind = kind, World = world, Lane = lane, Z = row.Z, Length = len });
                    end = Math.Max(end, row.Z + len);
                }
            }
            row.End = end;
        }

        /// <summary>A trail of coins (Real) or Star Shards (Mirror) leading to an open lane.</summary>
        private void EmitPickups(TrackRow row, float spacing)
        {
            for (int w = 0; w < 2; w++)
            {
                var world = (World)w;
                // Star Shards are rarer: they are the reward for flipping.
                if (!_rng.Chance(world == World.Real ? 0.6f : 0.45f)) continue;
                var cells = row.Of(world);
                int lane = _rng.Range(0, cells.Length);
                for (int tries = 0; tries < cells.Length && cells[lane] != Cell.Open; tries++) lane = (lane + 1) % cells.Length;
                if (cells[lane] != Cell.Open) continue;
                int count = _rng.Range(5, 9);
                // Start after the previous row's trains, so no coin sits inside one.
                float start = Math.Max(row.Z - spacing * 0.6f, _prevRowEnd + 1f);
                for (int i = 0; i < count; i++)
                {
                    float z = start + i * 1.6f;
                    if (z <= row.Z - 1f)
                        Pickups.Add(new Pickup { Id = _nextId++, Kind = world == World.Real ? PickupKind.Coin : PickupKind.Shard, World = world, Lane = lane, Z = z, Y = 0.8f });
                }
            }
        }

        private void Add(Obstacle o)
        {
            o.Id = _nextId++;
            Obstacles.Add(o);
        }

        private int[] Shuffled(int n)
        {
            var a = new int[n];
            for (int i = 0; i < n; i++) a[i] = i;
            for (int i = n - 1; i > 0; i--)
            {
                int j = _rng.Range(0, i + 1);
                int tmp = a[i];
                a[i] = a[j];
                a[j] = tmp;
            }
            return a;
        }

        private static float Lerp(float a, float b, float t) => a + (b - a) * t;
    }
}
