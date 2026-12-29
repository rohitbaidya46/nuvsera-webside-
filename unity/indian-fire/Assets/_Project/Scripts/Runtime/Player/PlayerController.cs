using Nuvsera.BattleRoyale.Input;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Player
{
    /// <summary>
    /// Runs the player's simulation at a fixed tick rate and smooths what you see between ticks.
    ///
    /// Each rendered frame: the collected input is fed to the motor once per tick that is due
    /// (0, 1 or more ticks depending on frame rate), then the visible model is placed between the last
    /// two tick positions. The game therefore plays the same at 30 FPS and at 120 FPS, and the motor
    /// already works the way a predicted network player must.
    ///
    /// When networking arrives, the netcode library (Fusion's FixedUpdateNetwork) replaces this loop
    /// and calls PlayerMotor.Simulate itself; this component is then only used offline (training ground).
    /// </summary>
    [DefaultExecutionOrder(60)]
    [RequireComponent(typeof(PlayerMotor))]
    public sealed class PlayerController : MonoBehaviour
    {
        [SerializeField] PlayerInputCollector input;
        [Tooltip("The model and anything else that should move smoothly. Must be a child of this object, without colliders.")]
        [SerializeField] Transform visual;
        [Tooltip("Simulation ticks per second. 60 offline; the multiplayer server will set its own (planned 30).")]
        [SerializeField, Range(10, 120)] int tickRate = 60;
        [Tooltip("At very low FPS, run at most this many ticks per frame (then slow down rather than freeze).")]
        [SerializeField, Range(1, 10)] int maxTicksPerFrame = 5;

        PlayerMotor _motor;
        float _accumulator;
        Vector3 _prevPos, _currPos;
        Quaternion _prevRot, _currRot;

        public PlayerMotor Motor => _motor;
        public PlayerInputCollector Input => input;
        public int TickRate => tickRate;
        public float TickDelta => 1f / tickRate;
        /// <summary>Position of the visible model this frame (between ticks). The camera follows this.</summary>
        public Vector3 SmoothedPosition => visual ? visual.position : transform.position;

        void Awake()
        {
            _motor = GetComponent<PlayerMotor>();
            if (!input) input = GetComponent<PlayerInputCollector>();
            if (visual && (!visual.IsChildOf(transform) || visual == transform))
            {
                Debug.LogError("PlayerController: 'visual' must be a child of the player.", this);
                visual = null;
            }
            ResetInterpolation();
        }

        /// <summary>Call after teleporting so the model doesn't glide from the old place.</summary>
        public void ResetInterpolation()
        {
            _prevPos = _currPos = transform.position;
            _prevRot = _currRot = transform.rotation;
        }

        void Update()
        {
            float dt = TickDelta;
            _accumulator += Mathf.Min(Time.deltaTime, dt * maxTicksPerFrame);

            while (_accumulator >= dt)
            {
                _accumulator -= dt;
                var frame = input ? input.ConsumeTick() : default;
                _prevPos = transform.position;
                _prevRot = transform.rotation;
                _motor.Simulate(frame, dt);
                _currPos = transform.position;
                _currRot = transform.rotation;
            }

            if (visual)
            {
                float alpha = _accumulator / dt;
                visual.SetPositionAndRotation(
                    Vector3.Lerp(_prevPos, _currPos, alpha),
                    Quaternion.Slerp(_prevRot, _currRot, alpha));
            }
        }
    }
}
