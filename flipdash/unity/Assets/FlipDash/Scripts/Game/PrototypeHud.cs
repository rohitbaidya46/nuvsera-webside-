using System.Collections.Generic;
using FlipDash.Core;
using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// A plain on-screen HUD for testing the prototype: score, coins, shards, the flip energy bar, the
    /// FLIP and BOARD buttons, pause, and the start and game-over panels. It is drawn with OnGUI so it
    /// needs no prefabs. Phase 6 replaces it with the real UI (uGUI/UI Toolkit, 10 languages).
    /// Buttons are at least 12 mm across on phones.
    /// </summary>
    public sealed class PrototypeHud
    {
        public enum Action { None, Start, Pause, Resume, Restart, Flip, Board }

        private readonly List<Rect> _buttonsBottomLeft = new List<Rect>();
        private GUIStyle _label, _big, _button, _small;
        private Texture2D _white;
        private float _scale;
        private float _flash;
        private Color _flashColor;

        /// <summary>Button areas in screen pixels with the origin at the bottom left, for the input router.</summary>
        public IList<Rect> ButtonAreas => _buttonsBottomLeft;

        public void Flash(Color c, float strength)
        {
            _flashColor = c;
            _flash = Mathf.Max(_flash, strength);
        }

        private void Styles()
        {
            float mm = Screen.dpi > 0 ? Screen.dpi / 25.4f : Screen.height / 120f;
            _scale = Mathf.Clamp(Mathf.Min(Screen.height, Screen.width) / 720f, 0.6f, 3f);
            if (_white == null)
            {
                _white = new Texture2D(1, 1);
                _white.SetPixel(0, 0, Color.white);
                _white.Apply();
            }
            _label = new GUIStyle(GUI.skin.label) { fontSize = Mathf.RoundToInt(26 * _scale), fontStyle = FontStyle.Bold };
            _label.normal.textColor = Color.white;
            _small = new GUIStyle(_label) { fontSize = Mathf.RoundToInt(18 * _scale), fontStyle = FontStyle.Normal, wordWrap = true };
            _big = new GUIStyle(_label) { fontSize = Mathf.RoundToInt(54 * _scale), alignment = TextAnchor.MiddleCenter };
            _button = new GUIStyle(GUI.skin.button) { fontSize = Mathf.RoundToInt(26 * _scale), fontStyle = FontStyle.Bold };
            _minButton = Mathf.Max(12f * mm, 84f * _scale);
        }

        private float _minButton;

        /// <summary>Called from OnGUI. Returns what the player pressed.</summary>
        public Action Draw(RunSimulation sim, RunnerGame.State state, long best, float dt)
        {
            Styles();
            var action = Action.None;
            _buttonsBottomLeft.Clear();
            float w = Screen.width, h = Screen.height, pad = 16f * _scale;
            var safe = Screen.safeArea;
            float top = h - safe.yMax + pad, left = safe.xMin + pad, right = safe.xMax - pad, bottom = h - safe.yMin - pad;

            // Portal flash on a world flip.
            if (_flash > 0f)
            {
                var c = _flashColor;
                c.a = _flash;
                Fill(new Rect(0, 0, w, h), c);
                _flash = Mathf.Max(0f, _flash - dt * 3.5f);
            }

            if (state == RunnerGame.State.Title)
            {
                Shade(w, h, 0.35f);
                GUI.Label(new Rect(0, h * 0.18f, w, 80 * _scale), "FLIP DASH", _big);
                GUI.Label(new Rect(0, h * 0.18f + 70 * _scale, w, 40 * _scale), "Two Worlds  ·  prototype", Centered(_label));
                GUI.Label(new Rect(w * 0.1f, h * 0.42f, w * 0.8f, 200 * _scale),
                    "Swipe ← → to change lane, ↑ to jump, ↓ to slide.\nTwo fingers up (or F) flips to the Mirror World.\nDouble tap (or Space) rides the board.\nPC: arrows / WASD, Enter to start. Gamepad: stick + A B X Y.",
                    Centered(_small));
                if (Button(new Rect(w * 0.5f - 150 * _scale, h * 0.7f, 300 * _scale, _minButton), "RUN!", h)) action = Action.Start;
                GUI.Label(new Rect(0, bottom - 30 * _scale, w, 30 * _scale), "Best: " + best + " m", Centered(_small));
                return action;
            }

            // Top bar.
            GUI.Label(new Rect(left, top, 400 * _scale, 40 * _scale), sim.Score.ToString("N0"), _label);
            GUI.Label(new Rect(left, top + 34 * _scale, 400 * _scale, 30 * _scale), "Coins " + sim.Coins + "   Shards " + sim.Shards, _small);
            if (Button(new Rect(right - _minButton, top, _minButton, _minButton), state == RunnerGame.State.Paused ? "▶" : "II", h))
                action = state == RunnerGame.State.Paused ? Action.Resume : Action.Pause;

            // Energy bar, under the score.
            var bar = new Rect(left, top + 70 * _scale, 240 * _scale, 18 * _scale);
            Fill(bar, new Color(0f, 0f, 0f, 0.45f));
            var fillColor = sim.World == World.Mirror ? new Color(0.35f, 0.95f, 1f) : sim.Energy.CanEnterMirror ? new Color(0.5f, 0.4f, 1f) : new Color(0.5f, 0.5f, 0.55f);
            Fill(new Rect(bar.x, bar.y, bar.width * sim.Energy.Value, bar.height), fillColor);
            Fill(new Rect(bar.x + bar.width * sim.Tuning.MinFlipEnergy, bar.y, 2f, bar.height), new Color(1f, 1f, 1f, 0.7f));
            if (sim.ChaserClose && !sim.IsOver)
                GUI.Label(new Rect(left, bar.yMax + 4 * _scale, 500 * _scale, 30 * _scale), "The Shadow Catcher is close!", _small);

            // FLIP and BOARD buttons, bottom right, where the thumb is.
            if (state == RunnerGame.State.Running)
            {
                var flipRect = new Rect(right - _minButton * 1.4f, bottom - _minButton * 1.4f, _minButton * 1.4f, _minButton * 1.4f);
                if (Button(flipRect, sim.World == World.Mirror ? "BACK" : "FLIP", h)) action = Action.Flip;
                var boardRect = new Rect(flipRect.x - _minButton * 1.15f - pad, bottom - _minButton, _minButton * 1.15f, _minButton);
                GUI.enabled = sim.BoardsLeft > 0 && sim.BoardTimer <= 0f;
                if (Button(boardRect, "BOARD " + sim.BoardsLeft, h)) action = Action.Board;
                GUI.enabled = true;
            }

            if (state == RunnerGame.State.Paused)
            {
                Shade(w, h, 0.5f);
                GUI.Label(new Rect(0, h * 0.3f, w, 80 * _scale), "Paused", _big);
                if (Button(new Rect(w * 0.5f - 150 * _scale, h * 0.5f, 300 * _scale, _minButton), "Resume", h)) action = Action.Resume;
                if (Button(new Rect(w * 0.5f - 150 * _scale, h * 0.5f + _minButton + pad, 300 * _scale, _minButton), "Restart", h)) action = Action.Restart;
            }

            if (state == RunnerGame.State.Over)
            {
                Shade(w, h, 0.5f);
                GUI.Label(new Rect(0, h * 0.2f, w, 80 * _scale), "Caught!", _big);
                GUI.Label(new Rect(0, h * 0.2f + 80 * _scale, w, 40 * _scale), sim.Score.ToString("N0") + " m   ·   best " + best + " m", Centered(_label));
                GUI.Label(new Rect(0, h * 0.2f + 125 * _scale, w, 40 * _scale), "Coins " + sim.Coins + "   Shards " + sim.Shards + "   Flips " + sim.Flips, Centered(_small));
                // Revive with gems or a rewarded ad comes with the economy (Phase 4); not in the prototype.
                if (Button(new Rect(w * 0.5f - 150 * _scale, h * 0.55f, 300 * _scale, _minButton), "Run again", h)) action = Action.Restart;
            }
            return action;
        }

        private bool Button(Rect r, string text, float screenH)
        {
            _buttonsBottomLeft.Add(new Rect(r.x, screenH - r.yMax, r.width, r.height));
            return GUI.Button(r, text, _button);
        }

        private static GUIStyle Centered(GUIStyle s) => new GUIStyle(s) { alignment = TextAnchor.MiddleCenter };

        private void Shade(float w, float h, float a) => Fill(new Rect(0, 0, w, h), new Color(0.03f, 0.02f, 0.08f, a));

        private void Fill(Rect r, Color c)
        {
            var old = GUI.color;
            GUI.color = c;
            GUI.DrawTexture(r, _white);
            GUI.color = old;
        }
    }
}
