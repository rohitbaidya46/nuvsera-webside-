using UnityEngine;

namespace Nuvsera.BattleRoyale.Input
{
    /// <summary>
    /// Turns per-render-frame input into per-simulation-tick input frames.
    /// Rendering runs at 30–120 FPS while the simulation runs at a fixed tick rate, so:
    ///  - the view angles are updated every rendered frame (the camera must feel instant);
    ///  - a button pressed and released between two ticks still reaches the next tick as Pressed and Held;
    ///  - when one rendered frame runs several ticks, only the first of them gets the Pressed edges.
    /// Plain C# (no MonoBehaviour) so it is covered by EditMode tests.
    /// </summary>
    public sealed class InputAccumulator
    {
        public float MinPitch = -70f;
        public float MaxPitch = 60f;

        public float Yaw { get; private set; }
        public float Pitch { get; private set; }
        public Vector2 Move { get; private set; }

        InputButtons _heldNow;
        InputButtons _heldSinceTick;
        InputButtons _pressedSinceTick;

        /// <summary>Adds one rendered frame of merged input from all sources.</summary>
        public void AddFrame(Vector2 move, Vector2 lookDegrees, InputButtons held, InputButtons pressed)
        {
            Move = Vector2.ClampMagnitude(move, 1f);
            Yaw = Mathf.Repeat(Yaw + lookDegrees.x, 360f);
            Pitch = Mathf.Clamp(Pitch + lookDegrees.y, MinPitch, MaxPitch);
            _heldNow = held;
            _heldSinceTick |= held | pressed;
            _pressedSinceTick |= pressed;
        }

        /// <summary>Sets the view direction directly (spawn, respawn, or a server correction).</summary>
        public void SetView(float yaw, float pitch)
        {
            Yaw = Mathf.Repeat(yaw, 360f);
            Pitch = Mathf.Clamp(pitch, MinPitch, MaxPitch);
        }

        /// <summary>Builds the input for the next simulation tick and starts collecting for the one after.</summary>
        public PlayerInputFrame ConsumeTick()
        {
            var frame = new PlayerInputFrame
            {
                Move = Move,
                Yaw = Yaw,
                Pitch = Pitch,
                Held = _heldSinceTick | _heldNow,
                Pressed = _pressedSinceTick,
            };
            _heldSinceTick = _heldNow;
            _pressedSinceTick = InputButtons.None;
            return frame;
        }

        /// <summary>Drops everything held or pressed (app paused, menu opened, player died).</summary>
        public void Clear()
        {
            Move = Vector2.zero;
            _heldNow = _heldSinceTick = _pressedSinceTick = InputButtons.None;
        }
    }
}
