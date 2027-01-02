using FlipDash.Core;
using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// The runner: a placeholder body with the glowing bracelet, a slide pose and a board under the feet.
    /// Phase 3 swaps in the real characters (rigged models with run, jump, slide and flip animations).
    /// </summary>
    public sealed class PlayerView
    {
        private readonly Transform _root, _body, _bracelet, _board;
        private readonly Renderer _bodyRenderer;

        public Transform Root => _root;

        public PlayerView(PrototypePalette palette, Transform parent)
        {
            _root = new GameObject("Runner").transform;
            _root.SetParent(parent, false);

            _body = ObjectPool.Primitive(PrimitiveType.Capsule, "Body").transform;
            _body.SetParent(_root, false);
            _bodyRenderer = _body.GetComponent<Renderer>();
            _bodyRenderer.sharedMaterial = palette.Solid(Look.Player);

            _bracelet = ObjectPool.Primitive(PrimitiveType.Sphere, "Bracelet").transform;
            _bracelet.SetParent(_body, false);
            _bracelet.localScale = new Vector3(0.35f, 0.12f, 0.35f);
            _bracelet.localPosition = new Vector3(0.55f, 0.05f, 0f);
            _bracelet.GetComponent<Renderer>().sharedMaterial = palette.Solid(Look.Bracelet);

            _board = ObjectPool.Primitive(PrimitiveType.Cube, "Board").transform;
            _board.SetParent(_root, false);
            _board.localScale = new Vector3(0.9f, 0.12f, 1.8f);
            _board.localPosition = new Vector3(0f, 0.06f, 0f);
            _board.GetComponent<Renderer>().sharedMaterial = palette.Solid(Look.Board);
        }

        public void Show(Vector3 pos, RunSimulation sim, float time)
        {
            _root.localPosition = pos;
            var m = sim.Motor;
            float h = m.Height;
            _body.localScale = new Vector3(0.8f, h * 0.5f, 0.8f); // a Unity capsule is 2 m tall at scale 1
            _body.localPosition = new Vector3(0f, h * 0.5f + (sim.BoardTimer > 0f ? 0.12f : 0f), 0f);
            // Lean into lane changes.
            float lean = Mathf.Clamp((sim.Tuning.LaneX(m.Lane) - m.X) * -12f, -20f, 20f);
            _body.localRotation = Quaternion.Euler(m.Sliding ? 20f : 0f, 0f, lean);
            _board.gameObject.SetActive(sim.BoardTimer > 0f);
            // Blink while invulnerable after a hit.
            _bodyRenderer.enabled = sim.Invulnerable <= 0f || Mathf.Repeat(time * 12f, 1f) > 0.35f;
            float pulse = 1f + 0.25f * Mathf.Sin(time * 8f) * (sim.World == World.Mirror ? 1f : 0.3f);
            _bracelet.localScale = new Vector3(0.35f, 0.12f, 0.35f) * pulse;
        }
    }

    /// <summary>
    /// The Shadow Catcher: a round, wobbly, friendly creature that bounces after you. It only comes
    /// into view after a stumble; a second stumble while it is close and it catches you (with a hug,
    /// in Phase 3). Never a police officer, never violent.
    /// </summary>
    public sealed class ChaserView
    {
        private readonly Transform _root;
        private float _distance = 14f, _x;

        public ChaserView(PrototypePalette palette, Transform parent)
        {
            _root = new GameObject("Shadow Catcher").transform;
            _root.SetParent(parent, false);
            var body = ObjectPool.Primitive(PrimitiveType.Sphere, "Body");
            body.transform.SetParent(_root, false);
            body.transform.localScale = new Vector3(1.6f, 1.4f, 1.6f);
            body.transform.localPosition = new Vector3(0f, 0.8f, 0f);
            body.GetComponent<Renderer>().sharedMaterial = palette.Solid(Look.Chaser);
            for (int i = 0; i < 2; i++)
            {
                var eye = ObjectPool.Primitive(PrimitiveType.Sphere, "Eye");
                eye.transform.SetParent(body.transform, false);
                eye.transform.localScale = new Vector3(0.22f, 0.3f, 0.12f);
                eye.transform.localPosition = new Vector3(i == 0 ? -0.2f : 0.2f, 0.15f, 0.45f);
                eye.GetComponent<Renderer>().sharedMaterial = palette.Solid(Look.ChaserEyes);
            }
        }

        public void Show(Vector3 runner, RunSimulation sim, float dt, float time)
        {
            // Close after a stumble, right on you at game over, otherwise far behind (out of view).
            float target = sim.IsOver ? 1.2f : sim.ChaserClose ? 3.6f : 16f;
            _distance = Mathf.MoveTowards(_distance, target, dt * (target < _distance ? 18f : 6f));
            _x = Mathf.Lerp(_x, runner.x, 1f - Mathf.Exp(-dt * 5f));
            float bounce = Mathf.Abs(Mathf.Sin(time * 9f)) * 0.35f;
            _root.localPosition = new Vector3(_x, bounce, runner.z - _distance);
            _root.gameObject.SetActive(_distance < 12f);
        }
    }
}
