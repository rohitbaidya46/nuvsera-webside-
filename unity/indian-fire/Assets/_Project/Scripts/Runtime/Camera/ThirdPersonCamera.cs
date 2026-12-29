using Nuvsera.BattleRoyale.Input;
using Nuvsera.BattleRoyale.Player;
using UnityEngine;

namespace Nuvsera.BattleRoyale.CameraRig
{
    /// <summary>
    /// Over-the-shoulder third-person camera.
    ///  - Rotation comes straight from the live view angles every rendered frame (no smoothing on aim).
    ///  - Height and distance follow the stance (lower and closer when crouched or prone).
    ///  - Pulls in instantly when a wall gets between it and the player, then eases back out.
    ///  - Widens the field of view a little while sprinting.
    /// Put it on the Main Camera (not a child of the player).
    /// </summary>
    [DefaultExecutionOrder(100)]
    [RequireComponent(typeof(Camera))]
    public sealed class ThirdPersonCamera : MonoBehaviour
    {
        [SerializeField] PlayerController player;

        [Header("Framing")]
        [Tooltip("Pivot height above the feet for Stand, Crouch, Prone.")]
        [SerializeField] Vector3 pivotHeights = new Vector3(1.6f, 1.15f, 0.5f);
        [Tooltip("Distance behind the pivot for Stand, Crouch, Prone.")]
        [SerializeField] Vector3 distances = new Vector3(3.2f, 2.8f, 2.3f);
        [Tooltip("Sideways offset: positive puts the character on the left of the screen (right shoulder view).")]
        [SerializeField] float shoulderOffset = 0.55f;
        [SerializeField] float stanceBlendTime = 0.15f;

        [Header("Field of view")]
        [SerializeField] float baseFov = 68f;
        [SerializeField] float sprintFovBonus = 6f;
        [SerializeField] float fovBlendSpeed = 40f;

        [Header("Collision")]
        [SerializeField] float collisionRadius = 0.2f;
        [SerializeField] LayerMask collisionMask = ~0;
        [Tooltip("How fast the camera moves back out after a wall is gone (metres per second).")]
        [SerializeField] float returnSpeed = 6f;
        [SerializeField] float minDistance = 0.4f;

        Camera _cam;
        float _pivotHeight, _pivotHeightVel;
        float _distance, _distanceVel, _currentDistance;
        readonly RaycastHit[] _hits = new RaycastHit[8];

        public void SetPlayer(PlayerController p)
        {
            player = p;
            Snap();
        }

        void Awake()
        {
            _cam = GetComponent<Camera>();
            _cam.fieldOfView = baseFov;
            Snap();
        }

        void Snap()
        {
            if (!player) return;
            int i = (int)(player.Motor ? player.Motor.Stance : Stance.Stand);
            _pivotHeight = pivotHeights[i];
            _distance = _currentDistance = distances[i];
        }

        void LateUpdate()
        {
            if (!player || !player.Input) return;
            var motor = player.Motor;
            int stance = (int)motor.Stance;

            _pivotHeight = Mathf.SmoothDamp(_pivotHeight, pivotHeights[stance], ref _pivotHeightVel, stanceBlendTime);
            _distance = Mathf.SmoothDamp(_distance, distances[stance], ref _distanceVel, stanceBlendTime);

            // Camera pitch is the opposite sign of "look up" in Unity's rotation convention.
            Quaternion rot = Quaternion.Euler(-player.Input.Pitch, player.Input.Yaw, 0f);
            Vector3 pivot = player.SmoothedPosition + Vector3.up * _pivotHeight;

            // 1) From the pivot out to the shoulder, 2) from the shoulder back to the camera position.
            Vector3 right = rot * Vector3.right;
            float side = CastDistance(pivot, right * Mathf.Sign(shoulderOffset), Mathf.Abs(shoulderOffset));
            Vector3 shoulder = pivot + right * (Mathf.Sign(shoulderOffset) * side);

            Vector3 back = rot * Vector3.back;
            float allowed = Mathf.Max(minDistance, CastDistance(shoulder, back, _distance));
            // In immediately (never see through walls), out gently (no popping).
            _currentDistance = allowed < _currentDistance ? allowed : Mathf.MoveTowards(_currentDistance, allowed, returnSpeed * Time.deltaTime);

            transform.SetPositionAndRotation(shoulder + back * _currentDistance, rot);

            float fov = baseFov + (motor.Sprinting ? sprintFovBonus : 0f);
            _cam.fieldOfView = Mathf.MoveTowards(_cam.fieldOfView, fov, fovBlendSpeed * Time.deltaTime);
        }

        /// <summary>How far a sphere can travel from origin along dir (up to maxDist), ignoring the player.</summary>
        float CastDistance(Vector3 origin, Vector3 dir, float maxDist)
        {
            if (maxDist <= 0f) return 0f;
            int n = Physics.SphereCastNonAlloc(origin, collisionRadius, dir, _hits, maxDist, collisionMask, QueryTriggerInteraction.Ignore);
            float best = maxDist;
            Transform playerRoot = player.transform;
            for (int i = 0; i < n; i++)
            {
                var h = _hits[i];
                if (h.collider.transform.IsChildOf(playerRoot)) continue;
                // distance 0 means the sphere started inside something: treat as fully blocked.
                if (h.distance < best) best = h.distance;
            }
            return best;
        }
    }
}
