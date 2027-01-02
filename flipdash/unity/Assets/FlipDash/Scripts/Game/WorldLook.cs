using FlipDash.Core;
using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// Sky, fog and light for each world, blended quickly on a flip: a warm sunny city for the Real
    /// World, a deep violet night with cyan light for the Mirror World.
    /// </summary>
    public sealed class WorldLook
    {
        private struct Mood
        {
            public Color Sky, Fog, Ambient, Sun;
            public float SunIntensity;
        }

        private static readonly Mood Real = new Mood
        {
            Sky = new Color(0.55f, 0.78f, 0.98f),
            Fog = new Color(0.80f, 0.86f, 0.95f),
            Ambient = new Color(0.62f, 0.62f, 0.66f),
            Sun = new Color(1.00f, 0.93f, 0.80f),
            SunIntensity = 1.25f,
        };

        private static readonly Mood Mirror = new Mood
        {
            Sky = new Color(0.07f, 0.03f, 0.18f),
            Fog = new Color(0.16f, 0.07f, 0.32f),
            Ambient = new Color(0.30f, 0.32f, 0.60f),
            Sun = new Color(0.55f, 0.75f, 1.00f),
            SunIntensity = 0.55f,
        };

        private readonly Camera _cam;
        private readonly Light _sun;
        private float _blend; // 0 = Real, 1 = Mirror

        public WorldLook(Camera cam, Light sun)
        {
            _cam = cam;
            _sun = sun;
            _cam.clearFlags = CameraClearFlags.SolidColor;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            // The fog hides the far end of the track, where new pieces appear.
            RenderSettings.fogStartDistance = 55f;
            RenderSettings.fogEndDistance = 165f;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            Apply(0f);
        }

        public void Update(World world, float dt)
        {
            float target = world == World.Mirror ? 1f : 0f;
            _blend = Mathf.MoveTowards(_blend, target, dt / 0.18f);
            Apply(_blend);
        }

        private void Apply(float k)
        {
            _cam.backgroundColor = Color.Lerp(Real.Sky, Mirror.Sky, k);
            RenderSettings.fogColor = Color.Lerp(Real.Fog, Mirror.Fog, k);
            RenderSettings.ambientLight = Color.Lerp(Real.Ambient, Mirror.Ambient, k);
            if (_sun != null)
            {
                _sun.color = Color.Lerp(Real.Sun, Mirror.Sun, k);
                _sun.intensity = Mathf.Lerp(Real.SunIntensity, Mirror.SunIntensity, k);
            }
        }
    }
}
