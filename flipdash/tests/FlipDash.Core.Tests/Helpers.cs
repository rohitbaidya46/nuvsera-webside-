using FlipDash.Core;

namespace FlipDash.Tests
{
    internal static class Helpers
    {
        /// <summary>A run whose generated track starts far away, so a test can place its own obstacles.</summary>
        public static RunSimulation EmptyRun(Tuning t = null)
        {
            t = t ?? new Tuning();
            t.SafeStart = 100000f;
            return new RunSimulation(1, t);
        }

        public static void Add(RunSimulation sim, ObstacleKind kind, int lane, float z, float length, World world = World.Real)
        {
            sim.Track.Obstacles.Add(new Obstacle { Id = 1000 + sim.Track.Obstacles.Count, Kind = kind, Lane = lane, Z = z, Length = length, World = world });
            sim.Track.Obstacles.Sort((a, b) => a.Z.CompareTo(b.Z));
        }

        /// <summary>Steps until the runner has passed z (or the run ends).</summary>
        public static void RunTo(RunSimulation sim, float z, System.Action perStep = null)
        {
            for (int i = 0; i < 100000 && !sim.IsOver && sim.Distance < z; i++)
            {
                perStep?.Invoke();
                sim.Step();
            }
        }
    }
}
