using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// Third-person camera behind and above the runner. It follows lane changes softly, barely follows
    /// jumps (so the horizon stays calm), and punches the field of view on a world flip.
    /// </summary>
    public sealed class CameraRig
    {
        private readonly Camera _cam;
        private readonly float _baseFov;
        private float _x, _y, _fovKick;

        public CameraRig(Camera cam)
        {
            _cam = cam;
            _baseFov = 62f;
            _cam.fieldOfView = _baseFov;
            _cam.nearClipPlane = 0.2f;
            _cam.farClipPlane = 220f;
        }

        public void Kick(float degrees) => _fovKick = degrees;

        public void Follow(Vector3 runner, float dt, float speed)
        {
            _x = Mathf.Lerp(_x, runner.x * 0.75f, 1f - Mathf.Exp(-dt * 10f));
            _y = Mathf.Lerp(_y, runner.y * 0.35f, 1f - Mathf.Exp(-dt * 6f));
            _fovKick = Mathf.Lerp(_fovKick, 0f, 1f - Mathf.Exp(-dt * 6f));
            // A little wider as you get faster.
            _cam.fieldOfView = _baseFov + Mathf.InverseLerp(11f, 27f, speed) * 6f + _fovKick;
            var pos = new Vector3(_x, 4.4f + _y, runner.z - 7.2f);
            _cam.transform.position = pos;
            _cam.transform.LookAt(new Vector3(_x * 0.9f, 1.3f + _y, runner.z + 7f));
        }
    }
}
