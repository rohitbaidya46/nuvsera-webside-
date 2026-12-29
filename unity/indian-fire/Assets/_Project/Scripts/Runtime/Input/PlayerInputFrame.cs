using System;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Input
{
    /// <summary>
    /// Every button the player can press, as bit flags so a whole frame of buttons fits in one ushort.
    /// Small and fixed-size on purpose: in the multiplayer phase this is what the client sends to the
    /// server each tick (the server never trusts positions from the client, only inputs).
    /// </summary>
    [Flags]
    public enum InputButtons : ushort
    {
        None = 0,
        Jump = 1 << 0,
        Sprint = 1 << 1,
        Crouch = 1 << 2,
        Prone = 1 << 3,
        // Reserved for the next features, so the network format doesn't change later.
        Fire = 1 << 4,
        Aim = 1 << 5,
        Reload = 1 << 6,
        Interact = 1 << 7,
        PeekLeft = 1 << 8,
        PeekRight = 1 << 9,
    }

    /// <summary>
    /// One simulation tick of player input.
    /// Move is the joystick (-1..1, magnitude ≤ 1). Yaw and Pitch are the absolute view angles in degrees.
    /// Held = buttons down at any time during the tick; Pressed = buttons that went down during the tick
    /// (so a quick tap between two ticks is never lost).
    /// </summary>
    public struct PlayerInputFrame
    {
        public Vector2 Move;
        public float Yaw;
        public float Pitch;
        public InputButtons Held;
        public InputButtons Pressed;

        public bool IsHeld(InputButtons b) => (Held & b) != 0;
        public bool WasPressed(InputButtons b) => (Pressed & b) != 0;

        public override string ToString() => $"move={Move} yaw={Yaw:0.0} pitch={Pitch:0.0} held={Held} pressed={Pressed}";
    }

    /// <summary>
    /// Anything that produces input: on-screen touch controls, keyboard and mouse, a gamepad, or a bot.
    /// The collector polls every source once per rendered frame and merges them.
    /// </summary>
    public interface IPlayerInputSource
    {
        /// <param name="move">Joystick value, -1..1.</param>
        /// <param name="lookDegrees">Camera rotation since the last poll, in degrees (x = yaw, y = pitch up).</param>
        /// <param name="held">Buttons currently down.</param>
        /// <param name="pressed">Buttons that went down since the last poll.</param>
        void Poll(out Vector2 move, out Vector2 lookDegrees, out InputButtons held, out InputButtons pressed);
    }
}
