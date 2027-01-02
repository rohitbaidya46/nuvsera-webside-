using System;
using System.Linq;
using FlipDash.Core;
using Xunit;
using static FlipDash.Tests.Helpers;

namespace FlipDash.Tests
{
    public class RngTests
    {
        [Fact]
        public void Matches_the_reference_sequence()
        {
            // Computed separately in Python: the server (any language) must produce the same numbers.
            var r = new Rng(12345);
            Assert.Equal(new uint[] { 518667457, 440444462, 4232892992, 3757857622, 3939018813, 1334683535 }, Enumerable.Range(0, 6).Select(_ => r.NextUInt()).ToArray());
            var z = new Rng(0);
            Assert.Equal(new uint[] { 3809008728, 1133695204, 53579671, 2891528803, 139681546, 2203266335 }, Enumerable.Range(0, 6).Select(_ => z.NextUInt()).ToArray());
        }

        [Fact]
        public void Floats_and_ranges_stay_in_bounds_and_are_spread_out()
        {
            var r = new Rng(7);
            var counts = new int[3];
            for (int i = 0; i < 30000; i++)
            {
                float f = r.NextFloat();
                Assert.InRange(f, 0f, 0.99999994f);
                counts[r.Range(0, 3)]++;
            }
            Assert.All(counts, c => Assert.InRange(c, 9400, 10600));
        }
    }

    public class GeneratorTests
    {
        private static TrackGenerator Gen(uint seed, float to = 6000f)
        {
            var g = new TrackGenerator(seed, new Tuning());
            g.EnsureGenerated(to);
            return g;
        }

        [Fact]
        public void The_same_seed_gives_the_same_track()
        {
            var a = Gen(99);
            var b = Gen(99);
            Assert.Equal(a.Obstacles.Count, b.Obstacles.Count);
            for (int i = 0; i < a.Obstacles.Count; i++)
            {
                Assert.Equal(a.Obstacles[i].Kind, b.Obstacles[i].Kind);
                Assert.Equal(a.Obstacles[i].Z, b.Obstacles[i].Z);
                Assert.Equal(a.Obstacles[i].Lane, b.Obstacles[i].Lane);
            }
            Assert.NotEqual(a.Obstacles.Select(o => o.Z).Take(40), Gen(100).Obstacles.Select(o => o.Z).Take(40));
        }

        [Fact]
        public void Every_row_is_fair()
        {
            var t = new Tuning();
            for (uint seed = 1; seed <= 60; seed++)
            {
                var g = Gen(seed);
                float lastForced = float.NegativeInfinity;
                for (int i = 0; i < g.Rows.Count; i++)
                {
                    var r = g.Rows[i];
                    bool Passable(Cell c) => c == Cell.Open || c == Cell.Jump || c == Cell.Slide || c == Cell.Gap;
                    bool realOk = r.Real.Any(Passable), mirrorOk = r.Mirror.Any(Passable);
                    Assert.True(realOk || mirrorOk, $"seed {seed} row at {r.Z}: no way through");
                    if (r.ForcesMirror)
                    {
                        Assert.True(r.Z >= t.FirstFlipZ);
                        Assert.True(r.Z - lastForced >= t.MinForcedMirrorSpacing, $"seed {seed}: forced Mirror rows too close at {r.Z}");
                        lastForced = r.Z;
                    }
                    else
                    {
                        Assert.True(realOk, $"seed {seed} row at {r.Z}: Real World closed outside a gate");
                    }
                    if (!r.ForcesReal) Assert.True(mirrorOk, $"seed {seed} row at {r.Z}: Mirror trapped");
                    if (i + 1 < g.Rows.Count)
                        Assert.True(g.Rows[i + 1].Z - r.End >= t.BlockClearance - 0.001f, $"seed {seed}: train at {r.Z} ends too close to the next row");
                }
            }
        }

        [Fact]
        public void Two_world_rows_open_a_Real_blocked_lane_in_the_Mirror()
        {
            int splitRows = 0;
            for (uint seed = 1; seed <= 20; seed++)
            {
                foreach (var r in Gen(seed).Rows)
                {
                    bool realBlocked = r.Real.Any(c => c != Cell.Open) && !r.ForcesMirror && r.Mirror.All(c => c != Cell.Void);
                    bool mirrorDiffers = Enumerable.Range(0, 3).Any(l => r.Real[l] != r.Mirror[l]);
                    if (!realBlocked || !mirrorDiffers) continue;
                    if (Enumerable.Range(0, 3).Any(l => r.Real[l] != Cell.Open && r.Mirror[l] == Cell.Open)) splitRows++;
                }
            }
            Assert.True(splitRows > 200, $"only {splitRows} two-world rows");
        }

        [Fact]
        public void Coins_are_never_inside_a_train_of_their_world()
        {
            for (uint seed = 1; seed <= 20; seed++)
            {
                var g = Gen(seed);
                foreach (var p in g.Pickups)
                    Assert.DoesNotContain(g.Obstacles, o => o.World == p.World && o.Kind == ObstacleKind.Block && o.Lane == p.Lane && p.Z >= o.Z && p.Z <= o.End);
                Assert.Contains(g.Pickups, p => p.World == World.Mirror);
            }
        }

        [Fact]
        public void Old_track_is_discarded_so_long_runs_use_constant_memory()
        {
            var g = Gen(3, 2000f);
            g.DiscardBefore(1500f);
            Assert.All(g.Obstacles, o => Assert.True(o.End >= 1500f));
            Assert.All(g.Rows, r => Assert.True(r.End >= 1500f));
        }
    }

    public class MotorTests
    {
        [Fact]
        public void Lanes_change_quickly_and_stop_at_the_edges()
        {
            var t = new Tuning();
            var m = new RunnerMotor(t);
            Assert.Equal(1, m.Lane);
            Assert.True(m.ChangeLane(-1));
            Assert.False(m.ChangeLane(-1));
            int steps = 0;
            while (Math.Abs(m.X - t.LaneX(0)) > 0.001f && steps < 100)
            {
                m.Step(Tuning.FixedDt, 10f);
                steps++;
            }
            Assert.InRange(steps * Tuning.FixedDt, 0.1f, 0.15f);
        }

        [Fact]
        public void A_jump_is_about_1_6_m_high_and_lasts_under_half_a_second()
        {
            var m = new RunnerMotor(new Tuning());
            Assert.True(m.Jump());
            Assert.False(m.Jump());
            float top = 0;
            int steps = 0;
            do
            {
                m.Step(Tuning.FixedDt, 10f);
                top = Math.Max(top, m.Y);
                steps++;
            } while (!m.Grounded && steps < 200);
            Assert.InRange(top, 1.5f, 1.7f);
            Assert.InRange(steps * Tuning.FixedDt, 0.43f, 0.49f);
        }

        [Fact]
        public void Swiping_down_in_the_air_drops_fast_and_slides_on_landing()
        {
            var m = new RunnerMotor(new Tuning());
            m.Jump();
            for (int i = 0; i < 6; i++) m.Step(Tuning.FixedDt, 10f);
            m.Slide();
            int steps = 0;
            while (!m.Grounded && steps < 100)
            {
                m.Step(Tuning.FixedDt, 10f);
                steps++;
            }
            Assert.True(steps < 8, $"took {steps} steps to land");
            Assert.True(m.Sliding);
        }
    }

    public class EnergyTests
    {
        [Fact]
        public void Drains_in_the_Mirror_refills_in_the_Real_World()
        {
            var t = new Tuning();
            var e = new FlipEnergy(t);
            for (int i = 0; i < 60 * 3; i++) e.Step(Tuning.FixedDt, World.Mirror, false);
            Assert.InRange(e.Value, 0.49f, 0.51f);
            for (int i = 0; i < 60 * 3; i++) e.Step(Tuning.FixedDt, World.Mirror, true);
            Assert.InRange(e.Value, 0.49f, 0.51f); // Flip Shield: free
            for (int i = 0; i < 60 * 10; i++) e.Step(Tuning.FixedDt, World.Real, false);
            Assert.Equal(1f, e.Value);
        }

        [Fact]
        public void The_Mirror_needs_a_minimum_charge_and_empty_pulls_you_back()
        {
            var sim = EmptyRun();
            sim.Energy.Value = 0.1f;
            sim.Send(Command.Flip);
            sim.Step();
            Assert.Equal(World.Real, sim.World);
            Assert.Contains(sim.Events, e => e.Type == SimEventType.FlipDenied);

            sim.Energy.Value = 0.3f;
            sim.Energy.Cooldown = 0f;
            sim.Send(Command.Flip);
            sim.Step();
            Assert.Equal(World.Mirror, sim.World);
            for (int i = 0; i < 60 * 3 && sim.World == World.Mirror; i++) sim.Step();
            Assert.Equal(World.Real, sim.World);
            Assert.Contains(sim.Events, e => e.Type == SimEventType.AutoReturn);
        }
    }

    public class RunRulesTests
    {
        [Fact]
        public void Score_is_distance_and_speed_rises_over_the_run()
        {
            var sim = EmptyRun();
            Assert.Equal(11f, sim.BaseSpeed(0f), 3);
            Assert.InRange(sim.BaseSpeed(300f), 25.5f, 27f);
            for (int i = 0; i < 600; i++) sim.Step();
            Assert.Equal((long)sim.Distance, sim.Score);
            Assert.InRange(sim.Distance, 116.5f, 117.5f); // speed rises from 11 m/s during these 10 s
        }

        [Fact]
        public void First_hit_stumbles_second_hit_soon_after_ends_the_run()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Barrier, 1, 30f, 0.5f);
            Add(sim, ObstacleKind.Barrier, 1, 60f, 0.5f);
            RunTo(sim, 35f);
            Assert.Equal(1, sim.Hits);
            Assert.True(sim.ChaserClose);
            Assert.False(sim.IsOver);
            RunTo(sim, 65f);
            Assert.True(sim.IsOver);
            Assert.Equal(2, sim.Hits);
        }

        [Fact]
        public void The_catcher_drops_back_after_a_while()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Barrier, 1, 20f, 0.5f);
            Add(sim, ObstacleKind.Barrier, 1, 200f, 0.5f); // more than 8 s later
            RunTo(sim, 205f);
            Assert.False(sim.IsOver);
            Assert.Equal(2, sim.Hits);
            Assert.Contains(sim.Events, e => e.Type == SimEventType.ChaserBack);
        }

        [Fact]
        public void Jumping_clears_barriers_and_sliding_clears_bars()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Barrier, 1, 30f, 0.5f);
            Add(sim, ObstacleKind.Bar, 1, 60f, 0.5f);
            RunTo(sim, 30.25f - sim.Speed * 0.231f);
            sim.Send(Command.Jump);
            RunTo(sim, 45f);
            RunTo(sim, 59.2f);
            sim.Send(Command.Slide);
            RunTo(sim, 70f);
            Assert.Equal(0, sim.Hits);
        }

        [Fact]
        public void Trains_can_only_be_avoided_by_changing_lane()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Block, 1, 30f, 12f);
            RunTo(sim, 28f);
            sim.Send(Command.Jump);
            RunTo(sim, 45f);
            Assert.Equal(1, sim.Hits);

            var side = EmptyRun();
            Add(side, ObstacleKind.Block, 1, 30f, 12f);
            side.Send(Command.Right);
            RunTo(side, 45f);
            Assert.Equal(0, side.Hits);
        }

        [Fact]
        public void Obstacles_only_exist_in_their_own_world()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Wall, -1, 30f, 1.5f, World.Real);
            RunTo(sim, 27f);
            sim.Send(Command.Flip);
            RunTo(sim, 34f);
            Assert.Equal(World.Mirror, sim.World);
            Assert.Equal(0, sim.Hits);
        }

        [Fact]
        public void A_Mirror_gap_stumbles_you_back_into_the_Real_World()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Gap, -1, 30f, 6f, World.Mirror);
            sim.Send(Command.Flip);
            RunTo(sim, 33f);
            Assert.Equal(1, sim.Hits);
            Assert.Equal(World.Real, sim.World);
            Assert.Contains(sim.Events, e => e.Type == SimEventType.Fell);
        }

        [Fact]
        public void The_board_absorbs_one_hit()
        {
            var sim = EmptyRun();
            Add(sim, ObstacleKind.Barrier, 1, 30f, 0.5f);
            Add(sim, ObstacleKind.Barrier, 1, 60f, 0.5f);
            sim.Send(Command.Board);
            RunTo(sim, 35f);
            Assert.Equal(0, sim.Hits);
            Assert.Contains(sim.Events, e => e.Type == SimEventType.BoardSaved);
            RunTo(sim, 65f);
            Assert.Equal(1, sim.Hits);
            Assert.Equal(sim.Tuning.BoardsPerRun - 1, sim.BoardsLeft);
        }

        [Fact]
        public void Coins_are_collected_only_in_their_own_world()
        {
            var sim = EmptyRun();
            sim.Track.Pickups.Add(new Pickup { Id = 1, World = World.Real, Lane = 1, Z = 20f, Y = 0.8f });
            sim.Track.Pickups.Add(new Pickup { Id = 2, Kind = PickupKind.Shard, World = World.Mirror, Lane = 1, Z = 21f, Y = 0.8f });
            sim.Track.Pickups.Add(new Pickup { Id = 3, World = World.Real, Lane = 0, Z = 22f, Y = 0.8f });
            RunTo(sim, 25f);
            Assert.Equal(1, sim.Coins);
            Assert.Equal(0, sim.Shards);
        }

        [Fact]
        public void Every_gate_has_energy_orbs_in_all_lanes_before_it()
        {
            for (uint seed = 1; seed <= 20; seed++)
            {
                var g = new TrackGenerator(seed, new Tuning());
                g.EnsureGenerated(6000f);
                foreach (var r in g.Rows.Where(r => r.ForcesMirror))
                {
                    var orbs = g.Pickups.Where(p => p.Kind == PickupKind.EnergyOrb && p.Z < r.Z && p.Z > r.Z - 40f).ToList();
                    Assert.Equal(3, orbs.Select(p => p.Lane).Distinct().Count());
                }
            }
            var sim = EmptyRun();
            var without = EmptyRun();
            sim.Energy.Value = without.Energy.Value = 0.1f;
            sim.Track.Pickups.Add(new Pickup { Id = 9, Kind = PickupKind.EnergyOrb, World = World.Real, Lane = 1, Z = 20f, Y = 0.8f });
            RunTo(sim, 22f);
            RunTo(without, 22f);
            Assert.InRange(sim.Energy.Value - without.Energy.Value, 0.44f, 0.46f);
        }
    }

    public class ReplayTests
    {
        [Fact]
        public void A_run_replays_exactly_from_its_seed_and_command_log()
        {
            var a = new RunSimulation(4242);
            var pilot = new AutoPilot(a);
            for (int i = 0; i < 60 * 90; i++)
            {
                pilot.Update();
                a.Step();
            }
            var log = a.Recorder;

            var b = new RunSimulation(4242);
            int next = 0;
            for (int i = 0; i < 60 * 90; i++)
            {
                while (next < log.Count && log.TickAt(next) == b.Tick) b.Send(log.CommandAt(next++));
                b.Step();
            }
            Assert.Equal(a.Distance, b.Distance);
            Assert.Equal(a.Coins, b.Coins);
            Assert.Equal(a.Shards, b.Shards);
            Assert.Equal(a.Hits, b.Hits);
            Assert.Equal(a.Summary().InputsHash, b.Summary().InputsHash);
            Assert.Equal(64, a.Summary().InputsHash.Length);
        }
    }

    public class AutoPilotTests
    {
        [Fact]
        public void Every_track_can_be_run_for_six_minutes_without_a_hit()
        {
            for (uint seed = 1; seed <= 40; seed++)
            {
                var sim = new RunSimulation(seed);
                var pilot = new AutoPilot(sim);
                for (int i = 0; i < 60 * 60 * 6 && !sim.IsOver; i++)
                {
                    pilot.Update();
                    sim.Events.Clear();
                    sim.Step();
                    if (sim.Hits > 0) break;
                }
                if (sim.Hits > 0)
                {
                    var hit = sim.Events.First(e => e.Type == SimEventType.Stumbled || e.Type == SimEventType.GameOver);
                    var o = sim.Track.Obstacles.FirstOrDefault(x => x.Id == hit.Id);
                    Assert.Fail($"seed {seed}: {sim.Hits} hits by {o.Kind} lane {o.Lane} {o.World} at {o.Z:F1}+{o.Length:F1}; runner at {sim.Distance:F1}, lane {sim.Motor.Lane}, y {sim.Motor.Y:F2}, world {sim.World}, speed {sim.Speed:F1}, energy {sim.Energy.Value:F2}");
                }
                Assert.True(sim.Speed > 25f);
                Assert.True(sim.Flips > 10, $"seed {seed}: only {sim.Flips} flips");
                Assert.True(sim.Shards > 0 && sim.Coins > 0);
            }
        }
    }

    public class SwipeTests
    {
        private static SwipeDetector Det()
        {
            var d = new SwipeDetector();
            d.Configure(1920f, 400f); // a phone
            return d;
        }

        [Theory]
        [InlineData(120f, 0f, Gesture.Right)]
        [InlineData(-120f, 10f, Gesture.Left)]
        [InlineData(5f, 120f, Gesture.Up)]
        [InlineData(0f, -120f, Gesture.Down)]
        public void A_swipe_fires_as_soon_as_it_is_long_enough(float dx, float dy, Gesture expected)
        {
            var d = Det();
            d.Begin(0, 500f, 500f, 0f);
            d.Move(0, 500f + dx * 0.2f, 500f + dy * 0.2f, 0.02f);
            Assert.Equal(Gesture.None, d.Poll());
            d.Move(0, 500f + dx, 500f + dy, 0.06f);
            Assert.Equal(expected, d.Poll());
            d.Move(0, 500f + dx * 2, 500f + dy * 2, 0.08f);
            d.End(0, 500f + dx * 2, 500f + dy * 2, 0.1f);
            Assert.Equal(Gesture.None, d.Poll()); // one swipe per touch
        }

        [Fact]
        public void Two_fingers_up_flips_and_does_not_jump()
        {
            var d = Det();
            d.Begin(0, 400f, 400f, 0f);
            d.Begin(1, 700f, 400f, 0.05f);
            d.Move(0, 400f, 520f, 0.1f);
            d.Move(1, 700f, 520f, 0.1f);
            Assert.Equal(Gesture.TwoFingerUp, d.Poll());
            Assert.Equal(Gesture.None, d.Poll());
            d.End(0, 400f, 600f, 0.2f);
            d.End(1, 700f, 600f, 0.2f);
            Assert.Equal(Gesture.None, d.Poll());
        }

        [Fact]
        public void Double_tap_uses_the_board_but_single_taps_do_nothing()
        {
            var d = Det();
            d.Begin(0, 500f, 500f, 0f);
            d.End(0, 502f, 500f, 0.08f);
            Assert.Equal(Gesture.None, d.Poll());
            d.Begin(0, 505f, 498f, 0.2f);
            d.End(0, 505f, 498f, 0.26f);
            Assert.Equal(Gesture.DoubleTap, d.Poll());
            d.Begin(0, 500f, 500f, 2f);
            d.End(0, 500f, 500f, 2.05f);
            Assert.Equal(Gesture.None, d.Poll());
        }

        [Fact]
        public void Gestures_map_to_game_commands()
        {
            Assert.Equal(Command.Flip, SwipeDetector.ToCommand(Gesture.TwoFingerUp));
            Assert.Equal(Command.Board, SwipeDetector.ToCommand(Gesture.DoubleTap));
            Assert.Null(SwipeDetector.ToCommand(Gesture.None));
        }
    }
}
