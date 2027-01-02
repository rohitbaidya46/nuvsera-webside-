using System;
using System.Collections.Generic;

namespace FlipDash.Core
{
    public enum Gesture
    {
        None,
        Left,
        Right,
        Up,
        Down,
        /// <summary>Two fingers swiped up together: flip worlds.</summary>
        TwoFingerUp,
        /// <summary>Use the board.</summary>
        DoubleTap,
    }

    /// <summary>
    /// Turns raw touches into swipes, two-finger swipes and double taps. Plain C# so it can be unit
    /// tested; the game feeds it from the Input System. Positions are in pixels with y pointing up
    /// (the Input System's convention).
    ///
    /// A swipe fires as soon as the finger has moved far enough, not when it lifts: that is what makes
    /// runners feel responsive.
    /// </summary>
    public sealed class SwipeDetector
    {
        private sealed class Finger
        {
            public float StartX, StartY, StartTime, X, Y;
            public bool Fired;
            public Finger Partner;
        }

        private readonly Dictionary<int, Finger> _fingers = new Dictionary<int, Finger>();
        private readonly Queue<Gesture> _out = new Queue<Gesture>();
        private float _lastTapTime = -10f, _lastTapX, _lastTapY;

        /// <summary>Distance that counts as a swipe. Set from the screen size with <see cref="Configure"/>.</summary>
        public float MinSwipe = 40f;
        public float MaxTapMove = 20f;
        public float MaxTapDuration = 0.25f;
        public float DoubleTapTime = 0.3f;
        /// <summary>A second finger that lands within this time of the first makes a two-finger gesture.</summary>
        public float TwoFingerWindow = 0.2f;

        /// <summary>About 5 mm for a swipe and 3 mm for a tap, with sensible minimums.</summary>
        public void Configure(float screenHeight, float dpi)
        {
            float mm = dpi > 0f ? dpi / 25.4f : screenHeight / 120f;
            MinSwipe = Math.Max(24f, Math.Min(mm * 5f, screenHeight * 0.08f));
            MaxTapMove = Math.Max(12f, mm * 3f);
        }

        public void Begin(int id, float x, float y, float time)
        {
            var f = new Finger { StartX = x, StartY = y, StartTime = time, X = x, Y = y };
            foreach (var other in _fingers.Values)
            {
                if (other.Partner == null && !other.Fired && time - other.StartTime <= TwoFingerWindow)
                {
                    other.Partner = f;
                    f.Partner = other;
                    break;
                }
            }
            _fingers[id] = f;
        }

        public void Move(int id, float x, float y, float time)
        {
            if (!_fingers.TryGetValue(id, out var f)) return;
            f.X = x;
            f.Y = y;
            if (f.Fired) return;

            if (f.Partner != null)
            {
                var p = f.Partner;
                float dy = ((f.Y - f.StartY) + (p.Y - p.StartY)) * 0.5f;
                if (dy >= MinSwipe * 0.8f)
                {
                    f.Fired = p.Fired = true;
                    _out.Enqueue(Gesture.TwoFingerUp);
                }
                return; // two fingers down: no single-finger swipes
            }

            float ddx = f.X - f.StartX, ddy = f.Y - f.StartY;
            if (ddx * ddx + ddy * ddy < MinSwipe * MinSwipe) return;
            f.Fired = true;
            if (Math.Abs(ddx) > Math.Abs(ddy)) _out.Enqueue(ddx > 0 ? Gesture.Right : Gesture.Left);
            else _out.Enqueue(ddy > 0 ? Gesture.Up : Gesture.Down);
        }

        public void End(int id, float x, float y, float time)
        {
            if (!_fingers.TryGetValue(id, out var f)) return;
            Move(id, x, y, time);
            _fingers.Remove(id);
            if (f.Partner != null) f.Partner.Partner = null;
            if (f.Fired || f.Partner != null) return;

            float dx = x - f.StartX, dy = y - f.StartY;
            bool tap = dx * dx + dy * dy <= MaxTapMove * MaxTapMove && time - f.StartTime <= MaxTapDuration;
            if (!tap) return;
            float tx = x - _lastTapX, ty = y - _lastTapY;
            if (time - _lastTapTime <= DoubleTapTime && tx * tx + ty * ty <= MinSwipe * MinSwipe * 4f)
            {
                _out.Enqueue(Gesture.DoubleTap);
                _lastTapTime = -10f; // a third tap starts a new pair
            }
            else
            {
                _lastTapTime = time;
                _lastTapX = x;
                _lastTapY = y;
            }
        }

        /// <summary>Lost touches (app paused, finger left the screen): forget them without a gesture.</summary>
        public void Cancel(int id) => _fingers.Remove(id);

        public Gesture Poll() => _out.Count > 0 ? _out.Dequeue() : Gesture.None;

        /// <summary>Swipes and double taps as game commands.</summary>
        public static Command? ToCommand(Gesture g)
        {
            switch (g)
            {
                case Gesture.Left: return Command.Left;
                case Gesture.Right: return Command.Right;
                case Gesture.Up: return Command.Jump;
                case Gesture.Down: return Command.Slide;
                case Gesture.TwoFingerUp: return Command.Flip;
                case Gesture.DoubleTap: return Command.Board;
                default: return null;
            }
        }
    }
}
