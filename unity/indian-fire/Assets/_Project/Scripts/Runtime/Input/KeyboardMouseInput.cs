using UnityEngine;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace Nuvsera.BattleRoyale.Input
{
    /// <summary>
    /// Keyboard, mouse and gamepad input, for the editor, PC/emulator players and controller support.
    ///   WASD move · mouse look (hold right mouse button, or press Tab to lock the cursor)
    ///   Space jump · Left Shift sprint (hold) · C crouch · Z prone
    ///   Gamepad: left stick move, right stick look, South (A/Cross) jump, East (B/Circle) crouch,
    ///            left stick click sprint, North (Y/Triangle) prone.
    /// Uses the Input System package when it is enabled (Unity 6 default), the old Input Manager otherwise.
    /// </summary>
    public sealed class KeyboardMouseInput : MonoBehaviour, IPlayerInputSource
    {
        [SerializeField] float mouseDegreesPerPixel = 0.12f;
        [SerializeField] float gamepadDegreesPerSecond = 200f;
        [SerializeField] float gamepadPitchDegreesPerSecond = 140f;
        [SerializeField] bool invertY;

        bool _cursorLocked;

        void OnDisable() => SetCursorLock(false);

        void SetCursorLock(bool locked)
        {
            _cursorLocked = locked;
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }

        public void Poll(out Vector2 move, out Vector2 lookDegrees, out InputButtons held, out InputButtons pressed)
        {
            move = Vector2.zero;
            lookDegrees = Vector2.zero;
            held = InputButtons.None;
            pressed = InputButtons.None;
            float ySign = invertY ? -1f : 1f;
#if ENABLE_INPUT_SYSTEM
            var kb = Keyboard.current;
            var mouse = Mouse.current;
            var pad = Gamepad.current;

            if (kb != null)
            {
                if (kb.tabKey.wasPressedThisFrame) SetCursorLock(!_cursorLocked);
                if (kb.escapeKey.wasPressedThisFrame) SetCursorLock(false);
                move = new Vector2(
                    (kb.dKey.isPressed ? 1f : 0f) - (kb.aKey.isPressed ? 1f : 0f),
                    (kb.wKey.isPressed ? 1f : 0f) - (kb.sKey.isPressed ? 1f : 0f));
                Key(kb.spaceKey.isPressed, kb.spaceKey.wasPressedThisFrame, InputButtons.Jump, ref held, ref pressed);
                Key(kb.leftShiftKey.isPressed, kb.leftShiftKey.wasPressedThisFrame, InputButtons.Sprint, ref held, ref pressed);
                Key(kb.cKey.isPressed, kb.cKey.wasPressedThisFrame, InputButtons.Crouch, ref held, ref pressed);
                Key(kb.zKey.isPressed, kb.zKey.wasPressedThisFrame, InputButtons.Prone, ref held, ref pressed);
            }
            if (mouse != null && (_cursorLocked || mouse.rightButton.isPressed))
            {
                Vector2 d = mouse.delta.ReadValue();
                lookDegrees += new Vector2(d.x, d.y * ySign) * mouseDegreesPerPixel;
            }
            if (pad != null)
            {
                Vector2 ls = pad.leftStick.ReadValue();
                if (ls.sqrMagnitude > move.sqrMagnitude) move = ls;
                Vector2 rs = pad.rightStick.ReadValue();
                // Square the stick for finer aim near the centre.
                rs = rs * rs.magnitude;
                lookDegrees += new Vector2(rs.x * gamepadDegreesPerSecond, rs.y * gamepadPitchDegreesPerSecond * ySign) * Time.unscaledDeltaTime;
                Key(pad.buttonSouth.isPressed, pad.buttonSouth.wasPressedThisFrame, InputButtons.Jump, ref held, ref pressed);
                Key(pad.leftStickButton.isPressed, pad.leftStickButton.wasPressedThisFrame, InputButtons.Sprint, ref held, ref pressed);
                Key(pad.buttonEast.isPressed, pad.buttonEast.wasPressedThisFrame, InputButtons.Crouch, ref held, ref pressed);
                Key(pad.buttonNorth.isPressed, pad.buttonNorth.wasPressedThisFrame, InputButtons.Prone, ref held, ref pressed);
            }
#else
            if (UnityEngine.Input.GetKeyDown(KeyCode.Tab)) SetCursorLock(!_cursorLocked);
            if (UnityEngine.Input.GetKeyDown(KeyCode.Escape)) SetCursorLock(false);
            move = new Vector2(UnityEngine.Input.GetAxisRaw("Horizontal"), UnityEngine.Input.GetAxisRaw("Vertical"));
            Key(UnityEngine.Input.GetKey(KeyCode.Space), UnityEngine.Input.GetKeyDown(KeyCode.Space), InputButtons.Jump, ref held, ref pressed);
            Key(UnityEngine.Input.GetKey(KeyCode.LeftShift), UnityEngine.Input.GetKeyDown(KeyCode.LeftShift), InputButtons.Sprint, ref held, ref pressed);
            Key(UnityEngine.Input.GetKey(KeyCode.C), UnityEngine.Input.GetKeyDown(KeyCode.C), InputButtons.Crouch, ref held, ref pressed);
            Key(UnityEngine.Input.GetKey(KeyCode.Z), UnityEngine.Input.GetKeyDown(KeyCode.Z), InputButtons.Prone, ref held, ref pressed);
            if (_cursorLocked || UnityEngine.Input.GetMouseButton(1))
            {
                // Legacy mouse axes are already in "pixels × 0.1"; scale to match the Input System path.
                lookDegrees = new Vector2(UnityEngine.Input.GetAxisRaw("Mouse X"), UnityEngine.Input.GetAxisRaw("Mouse Y") * ySign) * (mouseDegreesPerPixel * 10f);
            }
#endif
            move = Vector2.ClampMagnitude(move, 1f);
        }

        static void Key(bool isDown, bool wentDown, InputButtons b, ref InputButtons held, ref InputButtons pressed)
        {
            if (isDown) held |= b;
            if (wentDown) pressed |= b;
        }
    }
}
