using System.Collections.Generic;
using FlipDash.Core;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.EnhancedTouch;
using Touch = UnityEngine.InputSystem.EnhancedTouch.Touch;

namespace FlipDash.Game
{
    /// <summary>
    /// Reads every input device and turns it into game commands:
    ///   touch    swipe left/right = lane, up = jump, down = slide, two fingers up = flip, double tap = board
    ///   keyboard arrows or WASD, Space = board, F = flip, Esc/P = pause
    ///   gamepad  d-pad or left stick, A = jump, B = slide, Y = flip, X = board, Start = pause
    /// Touches that start on a HUD button are left to the button.
    /// </summary>
    public sealed class InputRouter
    {
        private readonly SwipeDetector _swipes = new SwipeDetector();
        private readonly List<Rect> _blocked = new List<Rect>();
        private readonly HashSet<int> _ignoredTouches = new HashSet<int>();
        private readonly List<Command> _out = new List<Command>();
        private Vector2 _lastStick;

        public bool PausePressed { get; private set; }
        /// <summary>Any key, tap or button this frame.</summary>
        public bool AnyPressed { get; private set; }
        /// <summary>Enter, or A / Start on a gamepad: starts or restarts a run from the menus.</summary>
        public bool StartPressed { get; private set; }

        public void Enable()
        {
            EnhancedTouchSupport.Enable();
            _swipes.Configure(Screen.height, Screen.dpi);
        }

        public void Disable()
        {
            if (EnhancedTouchSupport.enabled) EnhancedTouchSupport.Disable();
        }

        /// <summary>Screen rects (pixels, origin bottom-left) where touches belong to HUD buttons.</summary>
        public void SetBlockedAreas(IList<Rect> rects)
        {
            _blocked.Clear();
            _blocked.AddRange(rects);
        }

        /// <summary>Collects this frame's commands.</summary>
        public List<Command> Poll()
        {
            _out.Clear();
            PausePressed = false;
            AnyPressed = false;
            StartPressed = false;
            ReadTouches();
            ReadKeyboard();
            ReadGamepad();
            return _out;
        }

        private void ReadTouches()
        {
            float now = Time.unscaledTime;
            foreach (var touch in Touch.activeTouches)
            {
                int id = touch.touchId;
                Vector2 p = touch.screenPosition;
                switch (touch.phase)
                {
                    case UnityEngine.InputSystem.TouchPhase.Began:
                        AnyPressed = true;
                        if (OnHud(p))
                        {
                            _ignoredTouches.Add(id);
                            break;
                        }
                        _swipes.Begin(id, p.x, p.y, now);
                        break;
                    case UnityEngine.InputSystem.TouchPhase.Moved:
                    case UnityEngine.InputSystem.TouchPhase.Stationary:
                        if (!_ignoredTouches.Contains(id)) _swipes.Move(id, p.x, p.y, now);
                        break;
                    case UnityEngine.InputSystem.TouchPhase.Ended:
                        if (!_ignoredTouches.Remove(id)) _swipes.End(id, p.x, p.y, now);
                        break;
                    case UnityEngine.InputSystem.TouchPhase.Canceled:
                        if (!_ignoredTouches.Remove(id)) _swipes.Cancel(id);
                        break;
                }
            }
            for (var g = _swipes.Poll(); g != Gesture.None; g = _swipes.Poll())
            {
                var c = SwipeDetector.ToCommand(g);
                if (c.HasValue) _out.Add(c.Value);
            }
        }

        private bool OnHud(Vector2 p)
        {
            foreach (var r in _blocked)
                if (r.Contains(p)) return true;
            return false;
        }

        private void ReadKeyboard()
        {
            var k = Keyboard.current;
            if (k == null) return;
            if (k.anyKey.wasPressedThisFrame) AnyPressed = true;
            if (k.leftArrowKey.wasPressedThisFrame || k.aKey.wasPressedThisFrame) _out.Add(Command.Left);
            if (k.rightArrowKey.wasPressedThisFrame || k.dKey.wasPressedThisFrame) _out.Add(Command.Right);
            if (k.upArrowKey.wasPressedThisFrame || k.wKey.wasPressedThisFrame) _out.Add(Command.Jump);
            if (k.downArrowKey.wasPressedThisFrame || k.sKey.wasPressedThisFrame) _out.Add(Command.Slide);
            if (k.fKey.wasPressedThisFrame) _out.Add(Command.Flip);
            if (k.spaceKey.wasPressedThisFrame) _out.Add(Command.Board);
            if (k.escapeKey.wasPressedThisFrame || k.pKey.wasPressedThisFrame) PausePressed = true;
            if (k.enterKey.wasPressedThisFrame || k.numpadEnterKey.wasPressedThisFrame) StartPressed = true;
        }

        private void ReadGamepad()
        {
            var g = Gamepad.current;
            if (g == null) return;
            if (g.buttonSouth.wasPressedThisFrame || g.buttonEast.wasPressedThisFrame || g.buttonNorth.wasPressedThisFrame
                || g.buttonWest.wasPressedThisFrame || g.startButton.wasPressedThisFrame) AnyPressed = true;

            // The stick counts once per push, like a swipe: it must come back to the middle first.
            Vector2 s = g.leftStick.ReadValue();
            Vector2 d = g.dpad.ReadValue();
            Vector2 v = d.sqrMagnitude > s.sqrMagnitude ? d : s;
            Vector2 dir = Vector2.zero;
            if (v.magnitude > 0.6f) dir = Mathf.Abs(v.x) > Mathf.Abs(v.y) ? new Vector2(Mathf.Sign(v.x), 0f) : new Vector2(0f, Mathf.Sign(v.y));
            if (dir != _lastStick && dir != Vector2.zero)
            {
                if (dir.x < 0f) _out.Add(Command.Left);
                else if (dir.x > 0f) _out.Add(Command.Right);
                else if (dir.y > 0f) _out.Add(Command.Jump);
                else _out.Add(Command.Slide);
            }
            _lastStick = dir;

            if (g.buttonSouth.wasPressedThisFrame) _out.Add(Command.Jump);
            if (g.buttonEast.wasPressedThisFrame) _out.Add(Command.Slide);
            if (g.buttonNorth.wasPressedThisFrame || g.rightShoulder.wasPressedThisFrame) _out.Add(Command.Flip);
            if (g.buttonWest.wasPressedThisFrame || g.leftShoulder.wasPressedThisFrame) _out.Add(Command.Board);
            if (g.startButton.wasPressedThisFrame) PausePressed = true;
            if (g.buttonSouth.wasPressedThisFrame || g.startButton.wasPressedThisFrame) StartPressed = true;
        }
    }
}
