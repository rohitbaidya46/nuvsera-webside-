using UnityEngine;

namespace Nuvsera.BattleRoyale.Player
{
    /// <summary>
    /// Every movement number in one asset, so designers can tune feel without touching code, and the
    /// server and client always simulate with the same values (later: delivered by remote config with a
    /// version check, never changed per client).
    /// Create: Assets ▸ Create ▸ Nuvsera ▸ Player Movement Settings.
    /// </summary>
    [CreateAssetMenu(menuName = "Nuvsera/Player Movement Settings", fileName = "PlayerMovementSettings")]
    public sealed class PlayerMovementSettings : ScriptableObject
    {
        [Header("Speeds (metres per second)")]
        [Tooltip("Joystick pushed fully, standing.")] public float runSpeed = 4.6f;
        public float sprintSpeed = 6.4f;
        public float crouchSpeed = 2.3f;
        public float proneSpeed = 1.0f;
        [Tooltip("Speed with the joystick only slightly pushed (it scales up to the full speed).")] public float minAnalogSpeed = 1.2f;
        [Range(0.3f, 1f)] public float strafeMultiplier = 0.9f;
        [Range(0.3f, 1f)] public float backwardMultiplier = 0.75f;
        [Tooltip("How far forward the joystick must point to sprint (1 = straight ahead only).")]
        [Range(0f, 1f)] public float sprintForwardThreshold = 0.7f;

        [Header("Acceleration (m/s²)")]
        public float groundAcceleration = 32f;
        public float groundDeceleration = 40f;
        [Tooltip("Steering while in the air. Low values commit the player to a jump.")] public float airAcceleration = 6f;

        [Header("Jumping and gravity")]
        public float jumpHeight = 1.1f;
        [Tooltip("Higher than real (9.81) so jumps feel snappy instead of floaty.")] public float gravity = 22f;
        public float terminalFallSpeed = 50f;
        [Tooltip("A jump still works this long after walking off an edge.")] public float coyoteTime = 0.1f;
        [Tooltip("A jump pressed this long before landing still happens on landing.")] public float jumpBufferTime = 0.15f;
        [Tooltip("Small downward speed while grounded, so the player sticks to slopes and stairs.")] public float groundStickSpeed = 2f;

        [Header("Stances (capsule heights in metres)")]
        public float standHeight = 1.8f;
        public float crouchHeight = 1.2f;
        public float proneHeight = 0.6f;
        public float capsuleRadius = 0.3f;
        [Tooltip("How fast the capsule grows or shrinks between stances (metres per second).")] public float stanceChangeSpeed = 4f;
        [Tooltip("Steps up to this height are climbed without jumping (standing).")] public float stepOffset = 0.35f;
        public float slopeLimit = 45f;

        [Header("Turning")]
        [Tooltip("On: the character always faces where the camera looks and strafes (shooter style). Off: the character turns to face the way it walks.")]
        public bool faceCameraDirection = true;
        [Tooltip("Degrees per second when turning to face the walking direction.")] public float turnSpeed = 720f;

        public float HeightFor(Stance s) => s switch
        {
            Stance.Crouch => crouchHeight,
            Stance.Prone => proneHeight,
            _ => standHeight,
        };

        public float SpeedFor(Stance s) => s switch
        {
            Stance.Crouch => crouchSpeed,
            Stance.Prone => proneSpeed,
            _ => runSpeed,
        };

        void OnValidate()
        {
            capsuleRadius = Mathf.Max(0.1f, capsuleRadius);
            proneHeight = Mathf.Max(proneHeight, capsuleRadius * 2f);
            crouchHeight = Mathf.Max(crouchHeight, proneHeight);
            standHeight = Mathf.Max(standHeight, crouchHeight);
        }
    }

    public enum Stance : byte { Stand = 0, Crouch = 1, Prone = 2 }
}
