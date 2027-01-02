namespace FlipDash.Core
{
    public enum World
    {
        /// <summary>The colourful Indian city.</summary>
        Real = 0,
        /// <summary>The glowing neon version of the same place.</summary>
        Mirror = 1,
    }

    /// <summary>What one lane of one world holds in a row.</summary>
    public enum Cell
    {
        Open = 0,
        /// <summary>Low barrier: jump over it.</summary>
        Jump,
        /// <summary>Overhead bar: slide under it.</summary>
        Slide,
        /// <summary>A train or bus (Real) or crystal train (Mirror): change lane.</summary>
        Block,
        /// <summary>Mirror World: a short hole in a light platform. Jump over it.</summary>
        Gap,
        /// <summary>Real World: a closed crossing across all lanes. Only the Mirror World is open.</summary>
        Wall,
        /// <summary>Mirror World: the platforms end across all lanes. Only the Real World is open.</summary>
        Void,
    }

    public enum ObstacleKind
    {
        Barrier = 0,
        Bar,
        Block,
        Gap,
        Wall,
    }

    /// <summary>One obstacle on the track. Lane -1 means it spans all lanes.</summary>
    public struct Obstacle
    {
        public int Id;
        public ObstacleKind Kind;
        public World World;
        public int Lane;
        public float Z;
        public float Length;

        public float End => Z + Length;
        public bool AllLanes => Lane < 0;

        /// <summary>Bottom and top of the solid part, in metres above the track. Gaps have none.</summary>
        public static float Bottom(ObstacleKind k) => k == ObstacleKind.Bar ? 1.1f : 0f;

        public static float Top(ObstacleKind k)
        {
            switch (k)
            {
                case ObstacleKind.Barrier: return 1.0f;
                case ObstacleKind.Bar: return 3.0f;
                case ObstacleKind.Block: return 4.0f;
                case ObstacleKind.Wall: return 4.0f;
                default: return 0f;
            }
        }
    }

    public enum PickupKind
    {
        /// <summary>Real World money.</summary>
        Coin = 0,
        /// <summary>Mirror World money.</summary>
        Shard,
        /// <summary>Real World, just before every gate: recharges the bracelet so the flip is always possible.</summary>
        EnergyOrb,
    }

    /// <summary>A coin, Star Shard or energy orb.</summary>
    public struct Pickup
    {
        public int Id;
        public PickupKind Kind;
        public World World;
        public int Lane;
        public float Z;
        public float Y;
    }

    /// <summary>One row of the track: a cell for every lane in both worlds.</summary>
    public sealed class TrackRow
    {
        public float Z;
        /// <summary>Where the longest obstacle of the row ends.</summary>
        public float End;
        public readonly Cell[] Real;
        public readonly Cell[] Mirror;

        public TrackRow(int lanes)
        {
            Real = new Cell[lanes];
            Mirror = new Cell[lanes];
        }

        public Cell[] Of(World w) => w == World.Real ? Real : Mirror;

        /// <summary>True when every lane of the Real World is closed, so only the Mirror World gets through.</summary>
        public bool ForcesMirror => System.Array.TrueForAll(Real, c => c == Cell.Wall || c == Cell.Block);

        public bool ForcesReal => System.Array.TrueForAll(Mirror, c => c == Cell.Void || c == Cell.Block);
    }
}
