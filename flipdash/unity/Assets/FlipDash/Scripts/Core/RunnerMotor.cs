using System;

namespace FlipDash.Core
{
    /// <summary>
    /// The runner's body: forward motion, lanes, jump, slide and fast fall. It knows nothing about
    /// obstacles; <see cref="RunSimulation"/> checks collisions.
    /// </summary>
    public sealed class RunnerMotor
    {
        private readonly Tuning _t;
        private bool _slideOnLanding;

        public int Lane;
        /// <summary>Sideways position in metres (0 is the middle lane).</summary>
        public float X;
        /// <summary>Height of the feet above the track.</summary>
        public float Y;
        public float VelocityY;
        /// <summary>Distance run.</summary>
        public float Z;
        public float SlideTimer;

        public RunnerMotor(Tuning t)
        {
            _t = t;
            Lane = t.LaneCount / 2;
            X = t.LaneX(Lane);
        }

        public bool Grounded => Y <= 0f && VelocityY <= 0f;
        public bool Sliding => SlideTimer > 0f;
        public float Height => Sliding ? _t.SlideHeight : _t.StandHeight;

        /// <returns>False at the edge of the track.</returns>
        public bool ChangeLane(int direction)
        {
            int target = Math.Max(0, Math.Min(_t.LaneCount - 1, Lane + direction));
            if (target == Lane) return false;
            Lane = target;
            return true;
        }

        public bool Jump()
        {
            if (!Grounded) return false;
            VelocityY = _t.JumpVelocity;
            SlideTimer = 0f; // jumping cancels a slide
            _slideOnLanding = false;
            return true;
        }

        /// <summary>On the ground: slide. In the air: drop fast and slide when you land.</summary>
        public void Slide()
        {
            if (Grounded)
            {
                SlideTimer = _t.SlideDuration;
            }
            else
            {
                VelocityY = Math.Min(VelocityY, -_t.FastFallVelocity);
                _slideOnLanding = true;
            }
        }

        public void Step(float dt, float speed)
        {
            Z += speed * dt;

            float targetX = _t.LaneX(Lane);
            float maxStep = _t.LaneWidth / _t.LaneChangeTime * dt;
            float dx = targetX - X;
            X = Math.Abs(dx) <= maxStep ? targetX : X + Math.Sign(dx) * maxStep;

            if (Y > 0f || VelocityY > 0f)
            {
                // Exact for constant gravity, so the jump is the same height at any step size.
                Y += VelocityY * dt - 0.5f * _t.Gravity * dt * dt;
                VelocityY -= _t.Gravity * dt;
                if (Y <= 0f)
                {
                    Y = 0f;
                    VelocityY = 0f;
                    if (_slideOnLanding)
                    {
                        SlideTimer = _t.SlideDuration;
                        _slideOnLanding = false;
                    }
                }
            }

            if (SlideTimer > 0f) SlideTimer -= dt;
        }
    }
}
