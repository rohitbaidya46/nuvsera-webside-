using UnityEngine;

namespace Nuvsera.BattleRoyale.Player
{
    /// <summary>
    /// Feeds the motor's state to the character's Animator. Expected Animator parameters
    /// (missing ones are simply skipped, so a half-finished controller still works):
    ///   MoveX (float)    sideways speed, -1..1 of run speed (sprint goes up to about 1.4)
    ///   MoveY (float)    forward speed, same scale
    ///   Speed (float)    ground speed in m/s
    ///   Stance (int)     0 stand, 1 crouch, 2 prone
    ///   Grounded (bool)
    ///   VerticalSpeed (float)  m/s, for jump-up / falling blends
    ///   Sprinting (bool)
    ///   Jump (trigger), Land (trigger)
    /// Put this on the character model (the child under the player's Visual).
    /// </summary>
    [RequireComponent(typeof(Animator))]
    public sealed class PlayerAnimatorBridge : MonoBehaviour
    {
        [SerializeField] PlayerMotor motor;
        [SerializeField] float dampTime = 0.08f;

        static readonly int MoveX = Animator.StringToHash("MoveX");
        static readonly int MoveY = Animator.StringToHash("MoveY");
        static readonly int Speed = Animator.StringToHash("Speed");
        static readonly int StanceId = Animator.StringToHash("Stance");
        static readonly int GroundedId = Animator.StringToHash("Grounded");
        static readonly int VerticalSpeed = Animator.StringToHash("VerticalSpeed");
        static readonly int SprintingId = Animator.StringToHash("Sprinting");
        static readonly int JumpId = Animator.StringToHash("Jump");
        static readonly int LandId = Animator.StringToHash("Land");

        Animator _anim;
        int _present; // bit per parameter above, so missing parameters cost nothing and log nothing

        void Awake()
        {
            _anim = GetComponent<Animator>();
            if (!motor) motor = GetComponentInParent<PlayerMotor>();
            int[] ids = { MoveX, MoveY, Speed, StanceId, GroundedId, VerticalSpeed, SprintingId, JumpId, LandId };
            foreach (var p in _anim.parameters)
                for (int i = 0; i < ids.Length; i++)
                    if (p.nameHash == ids[i]) _present |= 1 << i;
        }

        void OnEnable()
        {
            if (!motor) return;
            motor.Jumped += OnJumped;
            motor.Landed += OnLanded;
        }

        void OnDisable()
        {
            if (!motor) return;
            motor.Jumped -= OnJumped;
            motor.Landed -= OnLanded;
        }

        bool Has(int bit) => (_present & (1 << bit)) != 0;

        void LateUpdate()
        {
            if (!motor || !_anim.runtimeAnimatorController) return;
            Vector3 local = Quaternion.Euler(0f, -motor.Yaw, 0f) * motor.Velocity;
            float run = Mathf.Max(0.01f, motor.Settings.runSpeed);
            float dt = Time.deltaTime;
            if (Has(0)) _anim.SetFloat(MoveX, local.x / run, dampTime, dt);
            if (Has(1)) _anim.SetFloat(MoveY, local.z / run, dampTime, dt);
            if (Has(2)) _anim.SetFloat(Speed, motor.PlanarSpeed, dampTime, dt);
            if (Has(3)) _anim.SetInteger(StanceId, (int)motor.Stance);
            if (Has(4)) _anim.SetBool(GroundedId, motor.Grounded);
            if (Has(5)) _anim.SetFloat(VerticalSpeed, motor.Velocity.y);
            if (Has(6)) _anim.SetBool(SprintingId, motor.Sprinting);
        }

        void OnJumped()
        {
            if (Has(7)) _anim.SetTrigger(JumpId);
        }

        void OnLanded(float fell)
        {
            if (Has(8)) _anim.SetTrigger(LandId);
        }
    }
}
