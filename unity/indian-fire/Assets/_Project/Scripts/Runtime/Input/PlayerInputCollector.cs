using UnityEngine;

namespace Nuvsera.BattleRoyale.Input
{
    /// <summary>
    /// Merges every input source on the player (touch controls, keyboard and mouse, gamepad) into one
    /// stream of tick frames for the motor, and keeps the live view angles for the camera.
    /// Merging: the strongest joystick wins, look deltas add up, buttons are OR-ed.
    /// </summary>
    // Runs after the EventSystem (order 0) has delivered this frame's touch events, and before PlayerController (60).
    [DefaultExecutionOrder(50)]
    public sealed class PlayerInputCollector : MonoBehaviour
    {
        [Tooltip("Components that implement IPlayerInputSource (MobileControls, KeyboardMouseInput, ...).")]
        [SerializeField] MonoBehaviour[] sources = new MonoBehaviour[0];

        [Header("View limits (degrees)")]
        [SerializeField] float minPitch = -70f;
        [SerializeField] float maxPitch = 60f;

        readonly InputAccumulator _acc = new InputAccumulator();
        IPlayerInputSource[] _sources = new IPlayerInputSource[0];

        /// <summary>Live view angles, updated every rendered frame. The camera reads these.</summary>
        public float Yaw => _acc.Yaw;
        public float Pitch => _acc.Pitch;
        public Vector2 Move => _acc.Move;

        /// <summary>When false (menus, death screen) input is ignored and cleared.</summary>
        public bool InputEnabled { get; set; } = true;

        void Awake()
        {
            _acc.MinPitch = minPitch;
            _acc.MaxPitch = maxPitch;
            _acc.SetView(transform.eulerAngles.y, 0f);
            SetSources(sources);
        }

        /// <summary>Replaces the input sources (used by the scene builder and when the HUD is swapped).</summary>
        public void SetSources(MonoBehaviour[] list)
        {
            sources = list ?? new MonoBehaviour[0];
            int n = 0;
            var found = new IPlayerInputSource[sources.Length];
            foreach (var s in sources)
            {
                if (s is IPlayerInputSource src) found[n++] = src;
                else if (s != null) Debug.LogWarning($"{s.name}/{s.GetType().Name} is not an IPlayerInputSource and is ignored.", this);
            }
            System.Array.Resize(ref found, n);
            _sources = found;
        }

        void Update()
        {
            var move = Vector2.zero;
            var look = Vector2.zero;
            var held = InputButtons.None;
            var pressed = InputButtons.None;

            for (int i = 0; i < _sources.Length; i++)
            {
                var src = _sources[i];
                if (src is Behaviour b && !b.isActiveAndEnabled) continue;
                src.Poll(out var m, out var l, out var h, out var p);
                if (m.sqrMagnitude > move.sqrMagnitude) move = m;
                look += l;
                held |= h;
                pressed |= p;
            }

            if (!InputEnabled)
            {
                _acc.Clear();
                return;
            }
            _acc.AddFrame(move, look, held, pressed);
        }

        /// <summary>Input for the next simulation tick (called by PlayerController).</summary>
        public PlayerInputFrame ConsumeTick() => _acc.ConsumeTick();

        public void SetView(float yaw, float pitch) => _acc.SetView(yaw, pitch);

        void OnApplicationPause(bool paused)
        {
            if (paused) _acc.Clear();
        }
    }
}
