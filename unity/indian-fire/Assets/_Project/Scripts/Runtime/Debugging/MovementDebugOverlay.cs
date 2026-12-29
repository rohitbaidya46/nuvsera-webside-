using Nuvsera.BattleRoyale.Player;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Debugging
{
    /// <summary>
    /// Small on-screen readout for testing movement: FPS, tick rate, stance, speed, grounded, sprint.
    /// Only shows in the editor and development builds; it removes itself from release builds.
    /// </summary>
    public sealed class MovementDebugOverlay : MonoBehaviour
    {
        [SerializeField] PlayerController player;
        [SerializeField] bool show = true;

        float _fps, _fpsTimer;
        int _frames;
        string _text = "";
        GUIStyle _style;

        void Awake()
        {
            if (!Debug.isDebugBuild) Destroy(this);
        }

        void Update()
        {
            _frames++;
            _fpsTimer += Time.unscaledDeltaTime;
            if (_fpsTimer < 0.5f) return;
            _fps = _frames / _fpsTimer;
            _frames = 0;
            _fpsTimer = 0f;
            if (!player || !player.Motor) return;
            var m = player.Motor;
            // Built twice a second, not every frame, so the overlay itself doesn't create garbage each frame.
            _text = $"FPS {_fps:0} (cap {Application.targetFrameRate})  ·  tick {player.TickRate} Hz\n" +
                    $"{m.Stance}  ·  {m.PlanarSpeed:0.0} m/s  ·  {(m.Grounded ? "grounded" : "air")}{(m.Sprinting ? "  ·  SPRINT" : "")}\n" +
                    $"height {m.CurrentHeight:0.00} m  ·  vy {m.Velocity.y:0.0}";
        }

        void OnGUI()
        {
            if (!show) return;
            _style ??= new GUIStyle(GUI.skin.label) { fontSize = Mathf.Max(14, Screen.height / 45), richText = false };
            var r = new Rect(12, 12, Screen.width * 0.6f, Screen.height * 0.2f);
            GUI.color = Color.black;
            GUI.Label(new Rect(r.x + 1, r.y + 1, r.width, r.height), _text, _style);
            GUI.color = Color.white;
            GUI.Label(r, _text, _style);
        }
    }
}
