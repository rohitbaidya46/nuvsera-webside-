using UnityEngine;
using UnityEngine.EventSystems;

namespace Nuvsera.BattleRoyale.UI.Mobile
{
    /// <summary>
    /// Right-hand camera swipe area. Put it on an invisible (alpha 0) Image covering the right part of the
    /// screen, placed under the buttons in the hierarchy so buttons get their touches first.
    ///
    /// Sensitivity is measured against the screen's height, so the same swipe turns the camera by the same
    /// amount on a small 720p phone and on a large tablet.
    /// </summary>
    public sealed class TouchLookArea : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        [Tooltip("Degrees turned by swiping the full height of the screen, at sensitivity 1.")]
        [SerializeField] float degreesPerScreenHeight = 180f;
        [SerializeField, Range(0.1f, 5f)] float sensitivityX = 1f;
        [SerializeField, Range(0.1f, 5f)] float sensitivityY = 0.8f;
        [SerializeField] bool invertY;

        int _pointerId = int.MinValue;
        Vector2 _pixels;

        public float SensitivityX { get => sensitivityX; set => sensitivityX = Mathf.Clamp(value, 0.1f, 5f); }
        public float SensitivityY { get => sensitivityY; set => sensitivityY = Mathf.Clamp(value, 0.1f, 5f); }
        public bool InvertY { get => invertY; set => invertY = value; }

        public void OnPointerDown(PointerEventData e)
        {
            if (_pointerId == int.MinValue) _pointerId = e.pointerId; // one finger steers; others are ignored
        }

        public void OnDrag(PointerEventData e)
        {
            if (e.pointerId == _pointerId) _pixels += e.delta;
        }

        public void OnPointerUp(PointerEventData e)
        {
            if (e.pointerId == _pointerId) _pointerId = int.MinValue;
        }

        void OnDisable()
        {
            _pointerId = int.MinValue;
            _pixels = Vector2.zero;
        }

        /// <summary>Degrees of look since the last call (x = yaw right, y = pitch up), then resets.</summary>
        public Vector2 ConsumeDegrees()
        {
            float scale = degreesPerScreenHeight / Mathf.Max(1, Screen.height);
            var d = new Vector2(_pixels.x * scale * sensitivityX, _pixels.y * scale * sensitivityY * (invertY ? -1f : 1f));
            _pixels = Vector2.zero;
            return d;
        }
    }
}
