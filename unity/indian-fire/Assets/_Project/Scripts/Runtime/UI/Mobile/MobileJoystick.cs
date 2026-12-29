using UnityEngine;
using UnityEngine.EventSystems;

namespace Nuvsera.BattleRoyale.UI.Mobile
{
    /// <summary>
    /// Left-hand movement joystick.
    ///  - Floating: the stick appears where the thumb lands inside the touch area (easier on any phone size),
    ///    or Fixed at its resting place.
    ///  - Dead zone, so a resting thumb doesn't creep.
    ///  - Sprint lock: drag the thumb well past the top of the stick (an indicator appears) and let go there:
    ///    the player keeps sprinting forward hands-free. Touching the stick again (or crouching) cancels it.
    /// Put this on a full-size, invisible (alpha 0) Image that covers the left part of the screen; set
    /// "background" and "knob" to the two child images.
    /// </summary>
    public sealed class MobileJoystick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        public enum Mode { Floating, Fixed }

        [SerializeField] Mode mode = Mode.Floating;
        [SerializeField] RectTransform background;
        [SerializeField] RectTransform knob;
        [Tooltip("How far the knob can move from the centre, in canvas units.")]
        [SerializeField] float radius = 110f;
        [SerializeField, Range(0f, 0.5f)] float deadZone = 0.12f;

        [Header("Sprint lock")]
        [SerializeField] bool sprintLockEnabled = true;
        [Tooltip("Drag this many radii above the centre to lock sprint.")]
        [SerializeField] float sprintLockDistance = 1.7f;
        [Tooltip("Shown above the joystick while sprint is locked (and while dragging into the lock).")]
        [SerializeField] GameObject sprintLockIndicator;

        [Header("Look")]
        [SerializeField, Range(0f, 1f)] float idleAlpha = 0.45f;
        [SerializeField] CanvasGroup visualGroup;

        RectTransform _area;
        Vector2 _restPosition;
        int _pointerId = int.MinValue;
        Vector2 _value;
        bool _inLockZone;
        bool _sprintStartEdge;

        /// <summary>Stick direction, -1..1 per axis, magnitude ≤ 1, dead zone removed.</summary>
        public Vector2 Value => SprintLocked ? Vector2.up : _value;
        /// <summary>Auto-sprint is on (the thumb let go inside the lock zone).</summary>
        public bool SprintLocked { get; private set; }
        /// <summary>Sprinting from the joystick: locked, or the thumb is currently in the lock zone.</summary>
        public bool SprintActive => SprintLocked || _inLockZone;
        public bool IsTouched => _pointerId != int.MinValue;

        void Awake()
        {
            _area = (RectTransform)transform;
            if (background) _restPosition = background.anchoredPosition;
            SetIdle();
        }

        void OnDisable()
        {
            _pointerId = int.MinValue;
            _inLockZone = false;
            _value = Vector2.zero;
            CancelSprintLock();
            SetIdle();
        }

        public void OnPointerDown(PointerEventData e)
        {
            if (IsTouched) return; // a second finger in the area is ignored
            _pointerId = e.pointerId;
            CancelSprintLock();
            if (mode == Mode.Floating && background && ScreenToArea(e, out var local))
                background.anchoredPosition = ClampInsideArea(local);
            if (visualGroup) visualGroup.alpha = 1f;
            UpdateKnob(e);
        }

        public void OnDrag(PointerEventData e)
        {
            if (e.pointerId == _pointerId) UpdateKnob(e);
        }

        public void OnPointerUp(PointerEventData e)
        {
            if (e.pointerId != _pointerId) return;
            _pointerId = int.MinValue;
            _value = Vector2.zero;
            if (_inLockZone) SprintLocked = true; // let go inside the zone: lock
            _inLockZone = false;
            if (!SprintLocked) SetIdle();
            else if (knob) knob.anchoredPosition = Vector2.up * radius;
        }

        /// <summary>True once each time the thumb enters the sprint zone (a "sprint pressed").</summary>
        public bool ConsumeSprintStart()
        {
            bool e = _sprintStartEdge;
            _sprintStartEdge = false;
            return e;
        }

        /// <summary>Stops a locked sprint (called when the motor stops sprinting, e.g. on crouch).</summary>
        public void CancelSprintLock()
        {
            if (!SprintLocked) return;
            SprintLocked = false;
            if (sprintLockIndicator) sprintLockIndicator.SetActive(false);
            if (!IsTouched) SetIdle();
        }

        void UpdateKnob(PointerEventData e)
        {
            if (!background || !ScreenToArea(e, out var local)) return;
            Vector2 offset = local - background.anchoredPosition;
            float dist = offset.magnitude;

            bool inZone = sprintLockEnabled && offset.y > radius * sprintLockDistance && Mathf.Abs(offset.x) < offset.y * 0.6f;
            if (inZone && !_inLockZone && !SprintLocked) _sprintStartEdge = true; // stands the player up if crouched
            _inLockZone = inZone;
            if (sprintLockIndicator) sprintLockIndicator.SetActive(_inLockZone || SprintLocked);

            Vector2 clamped = dist > radius ? offset / dist * radius : offset;
            if (knob) knob.anchoredPosition = clamped;

            // Remove the dead zone and rescale, so output starts at 0 just outside it.
            float t = Mathf.Clamp01(dist / radius);
            _value = t <= deadZone || dist < 0.0001f ? Vector2.zero : offset / dist * Mathf.InverseLerp(deadZone, 1f, t);
        }

        bool ScreenToArea(PointerEventData e, out Vector2 local)
        {
            bool ok = RectTransformUtility.ScreenPointToLocalPointInRectangle(_area, e.position, e.pressEventCamera, out var p);
            // anchoredPosition of the background is relative to the area's pivot, the same as p only when the
            // background's anchors sit at the pivot. The scene builder sets this up; keep it that way.
            local = p;
            return ok;
        }

        Vector2 ClampInsideArea(Vector2 p)
        {
            Rect r = _area.rect;
            float m = radius;
            return new Vector2(Mathf.Clamp(p.x, r.xMin + m, r.xMax - m), Mathf.Clamp(p.y, r.yMin + m, r.yMax - m));
        }

        void SetIdle()
        {
            if (background) background.anchoredPosition = _restPosition;
            if (knob) knob.anchoredPosition = Vector2.zero;
            if (visualGroup) visualGroup.alpha = idleAlpha;
            if (sprintLockIndicator) sprintLockIndicator.SetActive(SprintLocked);
        }
    }
}
