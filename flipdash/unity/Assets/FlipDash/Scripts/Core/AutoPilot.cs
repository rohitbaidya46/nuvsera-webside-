using System;

namespace FlipDash.Core
{
    /// <summary>
    /// Plays a run by itself. The tests use it to prove that every generated track can be finished
    /// without a hit, and the home screen can use it for the character running in the background.
    /// It reads the track the same way a player does: the next row, in both worlds.
    /// </summary>
    public sealed class AutoPilot
    {
        private readonly RunSimulation _sim;
        private readonly Tuning _t;
        private TrackRow _plannedRow;
        private World _targetWorld;
        private int _targetLane;
        private Cell _targetCell;

        public AutoPilot(RunSimulation sim)
        {
            _sim = sim;
            _t = sim.Tuning;
        }

        /// <summary>Call once before every <see cref="RunSimulation.Step"/>.</summary>
        public void Update()
        {
            if (_sim.IsOver) return;
            var m = _sim.Motor;
            float z = m.Z;

            TrackRow next = null;
            bool inside = false;
            foreach (var row in _sim.Track.Rows)
            {
                if (row.End + _t.PlayerHalfDepth + 0.2f < z) continue;
                if (row.Z - _t.PlayerHalfDepth - 0.1f <= z)
                {
                    inside = true; // keep lane and world until we are through this row
                    continue;
                }
                next = row;
                break;
            }
            if (next == null) return;

            // Re-plan every step until we reach the row: energy changes (orbs, drain) can open or close the Mirror.
            if (_plannedRow != next || !inside) Plan(next);

            float speed = Math.Max(_sim.Speed, 1f);
            float toStart = next.Z - z;

            if (!inside)
            {
                if (_targetLane != m.Lane) _sim.Send(_targetLane < m.Lane ? Command.Left : Command.Right);

                if (_targetWorld == World.Real && _sim.World == World.Mirror && _sim.Energy.CanLeaveMirror)
                    _sim.Send(Command.Flip);
                // Enter the Mirror as late as possible, to save energy.
                if (_targetWorld == World.Mirror && _sim.World == World.Real && toStart <= speed * 0.25f + 1f && _sim.Energy.CanEnterMirror)
                    _sim.Send(Command.Flip);
            }

            if (m.Grounded && (_targetCell == Cell.Jump || _targetCell == Cell.Gap))
            {
                float len = _targetCell == Cell.Gap ? _t.LaneGapLength : _t.SmallObstacleLength;
                // Time the jump so the middle of the obstacle passes under the top of the jump.
                float airCentre = _t.JumpVelocity / _t.Gravity;
                if (next.Z + len * 0.5f - z <= speed * airCentre) _sim.Send(Command.Jump);
            }
            if (_targetCell == Cell.Slide && m.Grounded && !m.Sliding && next.Z - _t.PlayerHalfDepth - z <= speed * 0.08f)
                _sim.Send(Command.Slide);
        }

        private void Plan(TrackRow row)
        {
            _plannedRow = row;
            var m = _sim.Motor;
            float speed = Math.Max(_sim.Speed, 1f);
            float timeToRow = (row.Z - _t.PlayerHalfDepth - m.Z) / speed;
            float best = float.MaxValue;
            for (int w = 0; w < 2; w++)
            {
                var world = (World)w;
                if (world == World.Mirror && !MirrorAffordable(row, speed)) continue;
                var cells = row.Of(world);
                for (int lane = 0; lane < cells.Length; lane++)
                {
                    var c = cells[lane];
                    if (c != Cell.Open && c != Cell.Jump && c != Cell.Slide && c != Cell.Gap) continue;
                    int moves = Math.Abs(lane - m.Lane);
                    float cost = moves + (world != _sim.World ? 0.6f : 0f) + (world == World.Mirror ? 0.8f : 0f) + (c != Cell.Open ? 0.3f : 0f);
                    if (timeToRow < moves * _t.LaneChangeTime + 0.05f) cost += 100f; // no time to get there
                    if (cost < best)
                    {
                        best = cost;
                        _targetWorld = world;
                        _targetLane = lane;
                        _targetCell = c;
                    }
                }
            }
        }

        private bool MirrorAffordable(TrackRow row, float speed)
        {
            float energy = _sim.Energy.Value;
            if (_sim.World == World.Real)
            {
                if (energy < _t.MinFlipEnergy) return false;
                energy -= _t.FlipCost;
            }
            float seconds = (row.End + 1f - _sim.Motor.Z) / speed + 0.3f;
            if (_sim.World == World.Real) seconds = (row.End + 1f - row.Z) / speed + 0.6f; // we flip just before the row
            return energy > seconds * _t.MirrorDrainPerSecond;
        }
    }
}
