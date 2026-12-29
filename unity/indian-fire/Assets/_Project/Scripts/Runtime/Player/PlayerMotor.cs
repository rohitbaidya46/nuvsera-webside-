using System;
using Nuvsera.BattleRoyale.Input;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Player
{
    /// <summary>
    /// Moves the player: run, sprint, crouch, prone, jump, gravity and stance changes, on a Unity
    /// CharacterController (kinematic, cheap, and predictable, which matters on low-end phones and for netcode).
    ///
    /// The whole motor is one step function, <see cref="Simulate"/>(input, dt), run at a fixed tick rate.
    /// Nothing reads Time, Update or the real input devices, so in the multiplayer phase:
    ///  - the server runs exactly this code with the inputs the client sent (it decides where everyone is),
    ///  - the client runs it too, to predict its own movement without waiting for the server,
    ///  - and <see cref="CaptureState"/> / <see cref="RestoreState"/> let the client rewind and replay
    ///    when the server corrects it.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] PlayerMovementSettings settings;

        /// <summary>Everything that changes from tick to tick. Small and copyable (network state later).</summary>
        [Serializable]
        public struct State
        {
            public Vector3 Position;
            public float Yaw;
            public Vector3 Velocity;
            public Stance Stance;
            public float Height;
            public bool Grounded;
            public bool Sprinting;
            public bool SprintSuppressed;
            public bool JumpedSinceGrounded;
            public float SimTime;
            public float LastGroundedTime;
            public float JumpBufferedUntil;
            public float FallStartY;
        }

        State _s;
        CharacterController _cc;
        readonly Collider[] _overlap = new Collider[8];

        // Events for animation, audio, HUD and (later) abilities such as reduced fall damage.
        public event Action<Stance> StanceChanged;
        public event Action Jumped;
        /// <summary>Raised on landing with the height fallen, in metres (for fall damage later).</summary>
        public event Action<float> Landed;
        /// <summary>Sprint stopped because of a stance change: the HUD switches its sprint toggle off.</summary>
        public event Action SprintInterrupted;

        public PlayerMovementSettings Settings => settings;
        public Stance Stance => _s.Stance;
        public bool Grounded => _s.Grounded;
        public bool Sprinting => _s.Sprinting;
        public Vector3 Velocity => _s.Velocity;
        public float CurrentHeight => _s.Height;
        public float Yaw => _s.Yaw;
        /// <summary>Speed along the ground, ignoring falling.</summary>
        public float PlanarSpeed => new Vector3(_s.Velocity.x, 0f, _s.Velocity.z).magnitude;

        void Awake() => Init();

        /// <summary>Sets up the controller. Safe to call again (tests create the motor in code).</summary>
        public void Init(PlayerMovementSettings s = null)
        {
            if (s != null) settings = s;
            if (settings == null)
            {
                Debug.LogWarning("PlayerMotor has no PlayerMovementSettings; using defaults.", this);
                settings = ScriptableObject.CreateInstance<PlayerMovementSettings>();
            }
            _cc = GetComponent<CharacterController>();
            _cc.radius = settings.capsuleRadius;
            _cc.slopeLimit = settings.slopeLimit;
            _cc.skinWidth = Mathf.Max(0.02f, settings.capsuleRadius * 0.1f);
            _cc.minMoveDistance = 0f; // tiny moves must still count, or slow crawling stalls
            _s = new State
            {
                Position = transform.position,
                Yaw = transform.eulerAngles.y,
                Stance = Stance.Stand,
                Height = settings.standHeight,
                FallStartY = transform.position.y,
            };
            ApplyCapsule(_s.Height);
        }

        /// <summary>Moves the player forward by one tick.</summary>
        public void Simulate(in PlayerInputFrame input, float dt)
        {
            if (dt <= 0f) return;
            _s.SimTime += dt;
            var set = settings;

            bool jumpPressed = input.WasPressed(InputButtons.Jump);
            UpdateStance(input, ref jumpPressed);
            UpdateCapsule(dt);
            UpdateFacing(input, dt);

            // --- Walking direction and target speed -------------------------------------------
            Vector2 stick = Vector2.ClampMagnitude(input.Move, 1f);
            float amount = stick.magnitude;
            Vector2 dir = amount > 0.001f ? stick / amount : Vector2.zero;

            // Sprint: standing, sprint held, not suppressed by a stance change, and pointing mostly forward.
            // A crouch pauses sprint until sprint is released or pressed again.
            if (!input.IsHeld(InputButtons.Sprint) || input.WasPressed(InputButtons.Sprint)) _s.SprintSuppressed = false;
            bool wantsSprint = input.IsHeld(InputButtons.Sprint) && !_s.SprintSuppressed && _s.Stance == Stance.Stand;
            // In the air a sprint carries on (keeps the jump's momentum) but cannot start.
            _s.Sprinting = wantsSprint && amount > 0.1f && dir.y >= set.sprintForwardThreshold && (_s.Grounded || _s.Sprinting);

            float speed;
            if (_s.Sprinting) speed = set.sprintSpeed;
            else
            {
                float full = set.SpeedFor(_s.Stance);
                float directional = dir.y >= 0f
                    ? Mathf.Lerp(set.strafeMultiplier, 1f, dir.y)
                    : Mathf.Lerp(set.strafeMultiplier, set.backwardMultiplier, -dir.y);
                // Analog stick: a small push walks, a full push runs.
                float analog = amount < 0.1f ? 0f : Mathf.Lerp(Mathf.Min(set.minAnalogSpeed, full), full, Mathf.InverseLerp(0.1f, 1f, amount));
                speed = analog * directional;
            }

            Quaternion yawRot = Quaternion.Euler(0f, input.Yaw, 0f);
            Vector3 targetPlanar = yawRot * new Vector3(dir.x, 0f, dir.y) * speed;

            Vector3 planar = new Vector3(_s.Velocity.x, 0f, _s.Velocity.z);
            float accel = _s.Grounded
                ? (targetPlanar.sqrMagnitude >= planar.sqrMagnitude ? set.groundAcceleration : set.groundDeceleration)
                : set.airAcceleration;
            planar = Vector3.MoveTowards(planar, targetPlanar, accel * dt);

            // --- Jumping and gravity -----------------------------------------------------------
            float vy = _s.Velocity.y;
            if (jumpPressed) _s.JumpBufferedUntil = _s.SimTime + set.jumpBufferTime;

            bool canJump = !_s.JumpedSinceGrounded && _s.Stance == Stance.Stand &&
                           (_s.Grounded || _s.SimTime - _s.LastGroundedTime <= set.coyoteTime);
            if (_s.SimTime <= _s.JumpBufferedUntil && canJump)
            {
                vy = Mathf.Sqrt(2f * set.gravity * set.jumpHeight);
                _s.JumpedSinceGrounded = true;
                _s.JumpBufferedUntil = 0f;
                _s.Grounded = false;
                Jumped?.Invoke();
            }
            else if (_s.Grounded && vy <= 0f)
            {
                vy = -set.groundStickSpeed;
            }
            else
            {
                vy = Mathf.Max(vy - set.gravity * dt, -set.terminalFallSpeed);
            }

            // --- Move --------------------------------------------------------------------------
            bool wasGrounded = _s.Grounded;
            Vector3 velocity = new Vector3(planar.x, vy, planar.z);
            Vector3 before = transform.position;
            CollisionFlags flags = _cc.Move(velocity * dt);
            Vector3 moved = (transform.position - before) / dt;

            _s.Grounded = (flags & CollisionFlags.Below) != 0 || _cc.isGrounded;
            if ((flags & CollisionFlags.Above) != 0 && vy > 0f) vy = 0f; // bumped a ceiling
            // Keep the speed we actually achieved, so walking into a wall doesn't build up speed.
            planar = new Vector3(moved.x, 0f, moved.z).sqrMagnitude < planar.sqrMagnitude ? new Vector3(moved.x, 0f, moved.z) : planar;
            _s.Velocity = new Vector3(planar.x, _s.Grounded && vy < 0f ? 0f : vy, planar.z);

            if (_s.Grounded)
            {
                if (!wasGrounded)
                {
                    float fell = Mathf.Max(0f, _s.FallStartY - transform.position.y);
                    Landed?.Invoke(fell);
                }
                _s.LastGroundedTime = _s.SimTime;
                _s.JumpedSinceGrounded = false;
                _s.FallStartY = transform.position.y;
            }
            else
            {
                _s.FallStartY = Mathf.Max(_s.FallStartY, transform.position.y);
            }
            _s.Position = transform.position;
        }

        // --- Stances ---------------------------------------------------------------------------

        /// <summary>
        /// Crouch and Prone buttons toggle. Jump stands up from crouch (and crouches from prone) instead of
        /// jumping. Sprint pressed while low stands the player up. Standing up only happens if there is room.
        /// </summary>
        void UpdateStance(in PlayerInputFrame input, ref bool jumpPressed)
        {
            Stance target = _s.Stance;

            if (input.WasPressed(InputButtons.Crouch))
                target = _s.Stance == Stance.Crouch ? Stance.Stand : Stance.Crouch;
            if (input.WasPressed(InputButtons.Prone))
                target = _s.Stance == Stance.Prone ? Stance.Stand : Stance.Prone;
            if (jumpPressed && _s.Stance != Stance.Stand)
            {
                target = _s.Stance == Stance.Prone ? Stance.Crouch : Stance.Stand;
                jumpPressed = false;
            }
            if (input.WasPressed(InputButtons.Sprint) && _s.Stance != Stance.Stand)
                target = Stance.Stand;

            if (target == _s.Stance) return;
            if (target == Stance.Prone && !_s.Grounded) return; // can't go prone in the air
            // Getting up: if there's no room to stand, try crouching instead of staying prone.
            if (settings.HeightFor(target) > _s.Height && !CanFit(settings.HeightFor(target)))
            {
                if (target == Stance.Stand && _s.Stance == Stance.Prone && CanFit(settings.crouchHeight)) target = Stance.Crouch;
                else return;
            }

            if (_s.Sprinting && target != Stance.Stand)
            {
                _s.SprintSuppressed = true;
                _s.Sprinting = false;
                SprintInterrupted?.Invoke();
            }
            _s.Stance = target;
            StanceChanged?.Invoke(target);
        }

        /// <summary>Grows or shrinks the capsule smoothly towards the stance height, never into a ceiling.</summary>
        void UpdateCapsule(float dt)
        {
            float target = settings.HeightFor(_s.Stance);
            if (Mathf.Approximately(_s.Height, target)) return;
            float next = Mathf.MoveTowards(_s.Height, target, settings.stanceChangeSpeed * dt);
            if (next > _s.Height && !CanFit(next))
            {
                // Something moved over us while standing up: go back down to the stance that fits.
                _s.Stance = CanFit(settings.crouchHeight) ? Stance.Crouch : Stance.Prone;
                StanceChanged?.Invoke(_s.Stance);
                return;
            }
            _s.Height = next;
            ApplyCapsule(next);
        }

        void ApplyCapsule(float height)
        {
            _cc.height = height;
            _cc.center = new Vector3(0f, height * 0.5f, 0f);
            // Unity requires stepOffset ≤ height; lower stances also climb less.
            _cc.stepOffset = Mathf.Min(settings.stepOffset * (height / settings.standHeight), height * 0.5f);
        }

        /// <summary>True if a capsule of this height fits at the player's position.</summary>
        public bool CanFit(float height)
        {
            float r = settings.capsuleRadius * 0.95f;
            Vector3 p = transform.position;
            Vector3 bottom = p + Vector3.up * (r + _cc.skinWidth + 0.05f); // lifted off the floor
            Vector3 top = p + Vector3.up * Mathf.Max(height - r, r + _cc.skinWidth + 0.05f);
            int n = Physics.OverlapCapsuleNonAlloc(bottom, top, r, _overlap, ~0, QueryTriggerInteraction.Ignore);
            for (int i = 0; i < n; i++)
                if (_overlap[i] != _cc && !_overlap[i].transform.IsChildOf(transform)) return false;
            return true;
        }

        void UpdateFacing(in PlayerInputFrame input, float dt)
        {
            float yaw;
            if (settings.faceCameraDirection) yaw = input.Yaw;
            else
            {
                Vector2 m = input.Move;
                yaw = _s.Yaw;
                if (m.sqrMagnitude > 0.01f)
                {
                    float moveYaw = input.Yaw + Mathf.Atan2(m.x, m.y) * Mathf.Rad2Deg;
                    yaw = Mathf.MoveTowardsAngle(_s.Yaw, moveYaw, settings.turnSpeed * dt);
                }
            }
            _s.Yaw = yaw;
            transform.rotation = Quaternion.Euler(0f, yaw, 0f);
        }

        // --- Netcode hooks ---------------------------------------------------------------------

        public State CaptureState()
        {
            _s.Position = transform.position;
            return _s;
        }

        /// <summary>Puts the player back to a saved state (server correction, then replay newer inputs).</summary>
        public void RestoreState(in State s)
        {
            _s = s;
            _cc.enabled = false; // CharacterController ignores transform writes while enabled
            transform.SetPositionAndRotation(s.Position, Quaternion.Euler(0f, s.Yaw, 0f));
            _cc.enabled = true;
            ApplyCapsule(s.Height);
        }

        /// <summary>Moves the player instantly (spawning, landing from the plane, tests).</summary>
        public void Teleport(Vector3 position, float yaw)
        {
            _cc.enabled = false;
            transform.SetPositionAndRotation(position, Quaternion.Euler(0f, yaw, 0f));
            _cc.enabled = true;
            _s.Position = position;
            _s.Yaw = yaw;
            _s.Velocity = Vector3.zero;
            _s.FallStartY = position.y;
        }
    }
}
