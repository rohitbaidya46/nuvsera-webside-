using System;
using System.Collections.Generic;

namespace FlipDash.Core
{
    /// <summary>What the player asked for this step. Values are stored in the run log: do not renumber.</summary>
    public enum Command : byte
    {
        Left = 1,
        Right = 2,
        Jump = 3,
        Slide = 4,
        Flip = 5,
        Board = 6,
    }

    public enum SimEventType
    {
        LaneChanged,
        Jumped,
        Slid,
        Flipped,
        /// <summary>Flip energy ran out: pulled back to the Real World.</summary>
        AutoReturn,
        /// <summary>Tried to enter the Mirror World without enough energy.</summary>
        FlipDenied,
        BoardOn,
        BoardOff,
        /// <summary>The board absorbed a hit.</summary>
        BoardSaved,
        Stumbled,
        /// <summary>Ran into a Mirror gap; the bracelet pulled you back to the Real World.</summary>
        Fell,
        /// <summary>The Shadow Catcher dropped back after a stumble.</summary>
        ChaserBack,
        Coin,
        Shard,
        EnergyOrb,
        GameOver,
    }

    public struct SimEvent
    {
        public SimEventType Type;
        /// <summary>Obstacle or pickup id, when the event has one.</summary>
        public int Id;
        public World World;
    }

    /// <summary>
    /// One run, stepped at a fixed 60 Hz. It holds every gameplay rule, so the game only shows it and
    /// feeds it commands, and the server can replay it from the seed and the command log.
    /// </summary>
    public sealed class RunSimulation
    {
        public readonly Tuning Tuning;
        public readonly uint Seed;
        public readonly TrackGenerator Track;
        public readonly RunnerMotor Motor;
        public readonly FlipEnergy Energy;
        public readonly RunRecorder Recorder = new RunRecorder();
        public readonly HashSet<int> Collected = new HashSet<int>();

        /// <summary>Filled during Step; the game reads and clears it every frame.</summary>
        public readonly List<SimEvent> Events = new List<SimEvent>();

        private readonly Queue<Command> _pending = new Queue<Command>();
        private float _stumbleTimer;

        public World World { get; private set; } = World.Real;
        public int Tick { get; private set; }
        public float Speed { get; private set; }
        public int Coins { get; private set; }
        public int Shards { get; private set; }
        public int Hits { get; private set; }
        public int Flips { get; private set; }
        public float ChaserTimer { get; private set; }
        public float Invulnerable { get; private set; }
        public float BoardTimer { get; private set; }
        public int BoardsLeft { get; private set; }
        public bool IsOver { get; private set; }

        public float Time => Tick * Tuning.FixedDt;
        public float Distance => Motor.Z;
        public long Score => (long)(Motor.Z * Tuning.ScoreMultiplier);
        public bool ChaserClose => ChaserTimer > 0f;

        public RunSimulation(uint seed, Tuning tuning = null)
        {
            Tuning = tuning ?? Tuning.Default;
            Seed = seed;
            Track = new TrackGenerator(seed, Tuning);
            Motor = new RunnerMotor(Tuning);
            Energy = new FlipEnergy(Tuning);
            BoardsLeft = Tuning.BoardsPerRun;
            Speed = Tuning.StartSpeed;
            Track.EnsureGenerated(300f);
        }

        /// <summary>Queues a command for the next step.</summary>
        public void Send(Command c)
        {
            if (!IsOver) _pending.Enqueue(c);
        }

        public float BaseSpeed(float time) =>
            Tuning.MaxSpeed - (Tuning.MaxSpeed - Tuning.StartSpeed) * (float)Math.Exp(-time / Tuning.SpeedTimeConstant);

        public void Step()
        {
            if (IsOver) return;
            while (_pending.Count > 0)
            {
                var c = _pending.Dequeue();
                Recorder.Record(Tick, c);
                Apply(c);
            }

            float dt = Tuning.FixedDt;
            float stumble = _stumbleTimer > 0f
                ? Tuning.StumbleSpeedFactor + (1f - Tuning.StumbleSpeedFactor) * (1f - _stumbleTimer / Tuning.StumbleRecovery)
                : 1f;
            Speed = BaseSpeed(Time) * stumble;
            Motor.Step(dt, Speed);
            Energy.Step(dt, World, false);
            if (World == World.Mirror && Energy.IsEmpty)
            {
                SetWorld(World.Real);
                Emit(SimEventType.AutoReturn);
            }

            if (_stumbleTimer > 0f) _stumbleTimer -= dt;
            if (Invulnerable > 0f) Invulnerable -= dt;
            if (ChaserTimer > 0f)
            {
                ChaserTimer -= dt;
                if (ChaserTimer <= 0f) Emit(SimEventType.ChaserBack);
            }
            if (BoardTimer > 0f)
            {
                BoardTimer -= dt;
                if (BoardTimer <= 0f) Emit(SimEventType.BoardOff);
            }

            Track.EnsureGenerated(Motor.Z + 250f);
            Track.DiscardBefore(Motor.Z - 40f);
            CheckObstacles();
            CheckPickups();
            Tick++;
        }

        private void Apply(Command c)
        {
            switch (c)
            {
                case Command.Left:
                case Command.Right:
                    if (Motor.ChangeLane(c == Command.Left ? -1 : 1)) Emit(SimEventType.LaneChanged);
                    break;
                case Command.Jump:
                    if (Motor.Jump()) Emit(SimEventType.Jumped);
                    break;
                case Command.Slide:
                    Motor.Slide();
                    Emit(SimEventType.Slid);
                    break;
                case Command.Flip:
                    if (World == World.Real)
                    {
                        if (Energy.CanEnterMirror) SetWorld(World.Mirror);
                        else Emit(SimEventType.FlipDenied);
                    }
                    else if (Energy.CanLeaveMirror)
                    {
                        SetWorld(World.Real);
                    }
                    break;
                case Command.Board:
                    if (BoardTimer <= 0f && BoardsLeft > 0)
                    {
                        BoardsLeft--;
                        BoardTimer = Tuning.BoardDuration;
                        Emit(SimEventType.BoardOn);
                    }
                    break;
            }
        }

        private void SetWorld(World w)
        {
            if (w == World) return;
            World = w;
            Energy.OnFlip(w);
            Flips++;
            Emit(SimEventType.Flipped);
        }

        private void CheckObstacles()
        {
            var t = Tuning;
            float z0 = Motor.Z - t.PlayerHalfDepth, z1 = Motor.Z + t.PlayerHalfDepth;
            float x0 = Motor.X - t.PlayerHalfWidth, x1 = Motor.X + t.PlayerHalfWidth;
            var list = Track.Obstacles;
            for (int i = 0; i < list.Count; i++)
            {
                var o = list[i];
                if (o.World != World) continue;
                if (o.Z > z1 + 1f) break; // sorted by Z within a row; rows are in order
                if (o.End < z0) continue;

                // Sideways overlap.
                if (!o.AllLanes)
                {
                    float cx = t.LaneX(o.Lane), half = t.LaneWidth * 0.44f;
                    if (x1 < cx - half || x0 > cx + half) continue;
                }

                bool hit;
                if (o.Kind == ObstacleKind.Gap)
                {
                    // A hole: only a problem if you are on the ground and your middle is over it.
                    hit = Motor.Grounded && Motor.Z >= o.Z && Motor.Z <= o.End;
                }
                else
                {
                    if (z1 < o.Z || z0 > o.End) continue;
                    float bottom = Obstacle.Bottom(o.Kind), top = Obstacle.Top(o.Kind);
                    hit = Motor.Y < top && Motor.Y + Motor.Height > bottom;
                }
                if (hit)
                {
                    Hit(o);
                    if (IsOver) return;
                }
            }
        }

        private void Hit(Obstacle o)
        {
            if (Invulnerable > 0f) return;
            bool fell = o.Kind == ObstacleKind.Gap;
            if (BoardTimer > 0f)
            {
                BoardTimer = 0f;
                Invulnerable = Tuning.HitInvulnerability;
                Emit(SimEventType.BoardSaved, o.Id);
                if (fell) SetWorld(World.Real);
                return;
            }

            Hits++;
            if (ChaserTimer > 0f)
            {
                IsOver = true;
                Emit(SimEventType.GameOver, o.Id);
                return;
            }
            ChaserTimer = Tuning.ChaserWindow;
            Invulnerable = Tuning.HitInvulnerability;
            _stumbleTimer = Tuning.StumbleRecovery;
            Emit(SimEventType.Stumbled, o.Id);
            if (fell)
            {
                SetWorld(World.Real);
                Emit(SimEventType.Fell, o.Id);
            }
        }

        private void CheckPickups()
        {
            var t = Tuning;
            var list = Track.Pickups;
            for (int i = 0; i < list.Count; i++)
            {
                var p = list[i];
                if (p.World != World || Collected.Contains(p.Id)) continue;
                if (Math.Abs(p.Z - Motor.Z) > 0.9f) continue;
                if (Math.Abs(t.LaneX(p.Lane) - Motor.X) > 1.0f) continue;
                if (p.Y < Motor.Y - 0.3f || p.Y > Motor.Y + Motor.Height + 0.3f) continue;
                Collected.Add(p.Id);
                switch (p.Kind)
                {
                    case PickupKind.Coin:
                        Coins++;
                        Emit(SimEventType.Coin, p.Id);
                        break;
                    case PickupKind.Shard:
                        Shards++;
                        Emit(SimEventType.Shard, p.Id);
                        break;
                    case PickupKind.EnergyOrb:
                        Energy.Value = Math.Min(1f, Energy.Value + Tuning.EnergyOrbCharge);
                        Emit(SimEventType.EnergyOrb, p.Id);
                        break;
                }
            }
        }

        private void Emit(SimEventType type, int id = -1) => Events.Add(new SimEvent { Type = type, Id = id, World = World });

        /// <summary>What the game sends to the server at the end of a run (Phase 5 signs it).</summary>
        public RunSummary Summary() => new RunSummary
        {
            Seed = Seed,
            Ticks = Tick,
            Distance = Motor.Z,
            Coins = Coins,
            Shards = Shards,
            Hits = Hits,
            Score = Score,
            Inputs = Recorder.Count,
            InputsHash = Recorder.HashHex(),
        };
    }
}
