using UnityEngine;

namespace Nuvsera.BattleRoyale.Player
{
    /// <summary>
    /// Prototype stand-in for the character model: stretches a capsule mesh to the motor's current height
    /// and lays it down when prone, so stance changes are visible before real art and animations exist.
    /// Delete it when the real character model is added.
    /// </summary>
    public sealed class StancePlaceholderVisual : MonoBehaviour
    {
        [SerializeField] PlayerMotor motor;
        [Tooltip("The capsule mesh (Unity's default capsule is 2 m tall and 1 m wide).")]
        [SerializeField] Transform body;
        [SerializeField] float width = 0.6f;
        [SerializeField] float proneLength = 1.7f;
        [SerializeField] float blendSpeed = 10f;

        float _lie; // 0 upright … 1 lying down

        void Awake()
        {
            if (!motor) motor = GetComponentInParent<PlayerMotor>();
        }

        void LateUpdate()
        {
            if (!motor || !body) return;
            _lie = Mathf.MoveTowards(_lie, motor.Stance == Stance.Prone ? 1f : 0f, blendSpeed * Time.deltaTime);
            float h = motor.CurrentHeight;
            // Upright: capsule height = motor height. Lying: capsule length = proneLength along the facing.
            float length = Mathf.Lerp(h, proneLength, _lie);
            float thick = Mathf.Lerp(width, Mathf.Min(width, h), _lie);
            body.localScale = new Vector3(width, length * 0.5f, thick);
            body.localRotation = Quaternion.Euler(90f * _lie, 0f, 0f);
            float centreY = Mathf.Lerp(h * 0.5f, thick * 0.5f, _lie);
            body.localPosition = new Vector3(0f, centreY, 0f);
        }
    }
}
