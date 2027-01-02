namespace FlipDash.Core
{
    /// <summary>
    /// Every gameplay number in one place. Units: metres, seconds, metres per second.
    /// Later these come from remote config, so they can be tuned without an app update.
    /// The server must use the same values as the client when it checks a run.
    /// </summary>
    public sealed class Tuning
    {
        // Lanes
        public int LaneCount = 3;
        public float LaneWidth = 2.5f;
        /// <summary>Seconds to move one lane sideways.</summary>
        public float LaneChangeTime = 0.12f;

        // Player body
        public float PlayerHalfWidth = 0.4f;
        public float PlayerHalfDepth = 0.4f;
        public float StandHeight = 1.8f;
        public float SlideHeight = 0.7f;

        // Jump and slide. Gravity 60 with jump speed 13.9 gives a 1.6 m jump that lasts 0.46 s.
        public float Gravity = 60f;
        public float JumpVelocity = 13.86f;
        /// <summary>Swipe down in the air: drop fast, then slide on landing.</summary>
        public float FastFallVelocity = 30f;
        public float SlideDuration = 0.6f;

        // Speed: starts at 11 m/s and eases towards 27 m/s (about 95% after 5.5 minutes),
        // tuned for 3 to 5 minute runs.
        public float StartSpeed = 11f;
        public float MaxSpeed = 27f;
        public float SpeedTimeConstant = 110f;

        // Hits and the Shadow Catcher
        /// <summary>After a stumble the catcher stays close this long; a second hit in that time ends the run.</summary>
        public float ChaserWindow = 8f;
        public float HitInvulnerability = 1.5f;
        /// <summary>Speed drops to this fraction on a stumble, then recovers over StumbleRecovery seconds.</summary>
        public float StumbleSpeedFactor = 0.7f;
        public float StumbleRecovery = 1.0f;

        // World flip
        public float MirrorDrainPerSecond = 1f / 6f;   // a full bar lasts 6 s in the Mirror World
        public float RealRechargePerSecond = 1f / 10f; // and refills in 10 s in the Real World
        public float MinFlipEnergy = 0.25f;            // needed to enter the Mirror World
        public float FlipCost = 0.05f;
        public float FlipCooldown = 0.3f;
        /// <summary>Energy from one orb. Orbs sit across all lanes before every gate.</summary>
        public float EnergyOrbCharge = 0.45f;
        public float EnergyOrbLead = 30f;

        // Board (double tap): absorbs one hit while it lasts. Boards get their own abilities in Phase 3.
        public float BoardDuration = 20f;
        public int BoardsPerRun = 3;

        // Track generation
        public float SafeStart = 60f;              // empty track before the first obstacle
        public float FirstFlipZ = 300f;            // no forced flips before this (the tutorial goes here)
        public float FullDifficultyDistance = 3000f;
        public float RowSpacingEasy = 24f;
        public float RowSpacingHard = 16f;
        public float RowSpacingJitter = 3f;
        /// <summary>Free track after a train before the next row, so two lane changes always fit.</summary>
        public float BlockClearance = 8f;
        public float MinBlockLength = 6f;
        public float MaxBlockLength = 18f;
        public float SmallObstacleLength = 0.5f;
        public float LaneGapLength = 3f;
        public float WallLength = 1.5f;
        public float VoidLength = 6f;
        /// <summary>Minimum distance between rows that force you into the Mirror World, so the bar can refill.</summary>
        public float MinForcedMirrorSpacing = 140f;
        public float MinVoidSpacing = 100f;

        // Score
        public float ScoreMultiplier = 1f;

        /// <summary>Fixed simulation step. The game always steps the run at 60 Hz, whatever the frame rate.</summary>
        public const float FixedDt = 1f / 60f;

        public static Tuning Default => new Tuning();

        public float LaneX(int lane) => (lane - (LaneCount - 1) * 0.5f) * LaneWidth;
    }
}
