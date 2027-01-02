using System;

namespace FlipDash.Core
{
    /// <summary>
    /// The bracelet's energy bar. It drains while you are in the Mirror World and refills in the
    /// Real World. When it runs out you are pulled back to the Real World.
    /// </summary>
    public sealed class FlipEnergy
    {
        private readonly Tuning _t;

        /// <summary>0 to 1.</summary>
        public float Value = 1f;
        public float Cooldown;

        public FlipEnergy(Tuning t) => _t = t;

        public bool CanEnterMirror => Value >= _t.MinFlipEnergy && Cooldown <= 0f;
        public bool CanLeaveMirror => Cooldown <= 0f;

        /// <summary>Call when the player flips. Entering the Mirror costs a little energy.</summary>
        public void OnFlip(World to)
        {
            Cooldown = _t.FlipCooldown;
            if (to == World.Mirror) Value = Math.Max(0f, Value - _t.FlipCost);
        }

        /// <param name="freeFlips">Flip Shield power-up (Phase 3): the Mirror costs nothing.</param>
        public void Step(float dt, World world, bool freeFlips)
        {
            if (Cooldown > 0f) Cooldown -= dt;
            if (world == World.Mirror)
            {
                if (!freeFlips) Value -= _t.MirrorDrainPerSecond * dt;
            }
            else
            {
                Value += _t.RealRechargePerSecond * dt;
            }
            Value = Math.Max(0f, Math.Min(1f, Value));
        }

        public bool IsEmpty => Value <= 0f;
    }
}
