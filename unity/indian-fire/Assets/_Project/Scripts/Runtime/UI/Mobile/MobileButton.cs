using Nuvsera.BattleRoyale.Input;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Nuvsera.BattleRoyale.UI.Mobile
{
    /// <summary>
    /// An on-screen action button (Jump, Crouch, Prone, Sprint, and later Fire, Reload...).
    ///  - Tap: one press per touch.
    ///  - Hold: held while the finger is down.
    ///  - Toggle: each touch switches it on or off (sprint toggle).
    /// Reacts on finger down, not on release, so it feels instant. The button image gets brighter
    /// while pressed or switched on.
    /// </summary>
    public sealed class MobileButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler
    {
        public enum Mode { Tap, Hold, Toggle }

        [SerializeField] InputButtons button = InputButtons.Jump;
        [SerializeField] Mode mode = Mode.Tap;
        [SerializeField] Graphic graphic;
        [SerializeField] Color normalColor = new Color(1f, 1f, 1f, 0.35f);
        [SerializeField] Color activeColor = new Color(1f, 0.78f, 0.25f, 0.9f);

        int _pointerId = int.MinValue;
        bool _pressedEdge;
        bool _on;

        public InputButtons Button => button;
        public Mode ButtonMode => mode;
        /// <summary>For Toggle buttons: whether the toggle is on.</summary>
        public bool IsOn => _on;

        void Awake()
        {
            if (!graphic) graphic = GetComponent<Graphic>();
            Refresh();
        }

        void OnDisable()
        {
            _pointerId = int.MinValue;
            _pressedEdge = false;
            if (mode != Mode.Toggle) _on = false;
            Refresh();
        }

        public void OnPointerDown(PointerEventData e)
        {
            if (_pointerId != int.MinValue) return;
            _pointerId = e.pointerId;
            if (mode == Mode.Toggle)
            {
                _on = !_on;
                if (_on) _pressedEdge = true;
            }
            else
            {
                _on = true;
                _pressedEdge = true;
            }
            Refresh();
        }

        public void OnPointerUp(PointerEventData e)
        {
            if (e.pointerId != _pointerId) return;
            _pointerId = int.MinValue;
            if (mode != Mode.Toggle) _on = false;
            Refresh();
        }

        /// <summary>Switches a toggle from code, without a press (e.g. sprint stopped by crouching).</summary>
        public void SetOn(bool on)
        {
            _on = on;
            Refresh();
        }

        /// <summary>Held state and press edge since the last poll.</summary>
        public void Poll(out bool held, out bool pressed)
        {
            pressed = _pressedEdge;
            _pressedEdge = false;
            // A Tap button reports only its press edge; Hold and Toggle report being held.
            held = mode == Mode.Tap ? pressed : _on;
        }

        void Refresh()
        {
            if (graphic) graphic.color = _on ? activeColor : normalColor;
        }
    }
}
