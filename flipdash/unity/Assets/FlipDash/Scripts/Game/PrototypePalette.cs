using UnityEngine;
using UnityEngine.Rendering;

namespace FlipDash.Game
{
    /// <summary>Every look the prototype uses. The order is stored in the palette asset: add new looks at the end.</summary>
    public enum Look
    {
        RealFloor,
        MirrorFloor,
        RealBarrier,
        RealBar,
        RealBlock,
        RealWall,
        MirrorBarrier,
        MirrorBar,
        MirrorBlock,
        MirrorGap,
        Coin,
        Shard,
        EnergyOrb,
        Player,
        Bracelet,
        Board,
        Chaser,
        ChaserEyes,
        RealBuildingA,
        RealBuildingB,
        RealBuildingC,
        MirrorPillarA,
        MirrorPillarB,
        LaneLine,
    }

    /// <summary>
    /// Prototype materials: a solid and a see-through "ghost" version of every look. The ghost shows
    /// the other world faintly, so players can read both worlds and flip at the right moment.
    /// Phase 3 replaces these block colours with the Kolkata and Mirror Kolkata art.
    ///
    /// Made as assets by "Flip Dash > Create Prototype Scene", so the shaders end up in builds.
    /// </summary>
    [CreateAssetMenu(menuName = "Flip Dash/Prototype Palette")]
    public sealed class PrototypePalette : ScriptableObject
    {
        public Material[] solid;
        public Material[] ghost;

        public Material Solid(Look l) => solid[(int)l];
        public Material Ghost(Look l) => ghost[(int)l];

        public const float GhostAlpha = 0.22f;

        /// <summary>Base colour and whether it glows.</summary>
        public static (Color color, bool glow) Spec(Look l)
        {
            switch (l)
            {
                case Look.RealFloor: return (new Color(0.55f, 0.52f, 0.48f), false);      // worn city road
                case Look.MirrorFloor: return (new Color(0.18f, 0.12f, 0.42f), true);     // light platforms
                case Look.RealBarrier: return (new Color(0.98f, 0.62f, 0.10f), false);    // marigold-orange barrier
                case Look.RealBar: return (new Color(0.86f, 0.18f, 0.22f), false);        // shop sign board
                case Look.RealBlock: return (new Color(0.13f, 0.45f, 0.78f), false);      // local train blue
                case Look.RealWall: return (new Color(0.95f, 0.85f, 0.20f), false);       // crossing gate yellow
                case Look.MirrorBarrier: return (new Color(0.10f, 0.95f, 0.85f), true);   // crystal hedge
                case Look.MirrorBar: return (new Color(1.00f, 0.30f, 0.85f), true);       // light arch
                case Look.MirrorBlock: return (new Color(0.55f, 0.35f, 1.00f), true);     // crystal train
                case Look.MirrorGap: return (new Color(0.02f, 0.01f, 0.06f), false);      // the void
                case Look.Coin: return (new Color(1.00f, 0.80f, 0.15f), false);
                case Look.Shard: return (new Color(0.40f, 0.95f, 1.00f), true);
                case Look.EnergyOrb: return (new Color(0.35f, 1.00f, 0.45f), true);
                case Look.Player: return (new Color(0.95f, 0.45f, 0.20f), false);
                case Look.Bracelet: return (new Color(0.30f, 0.90f, 1.00f), true);
                case Look.Board: return (new Color(0.20f, 0.85f, 0.55f), true);
                case Look.Chaser: return (new Color(0.35f, 0.20f, 0.55f), false);         // a soft purple blob, not scary
                case Look.ChaserEyes: return (new Color(1f, 1f, 1f), true);
                case Look.RealBuildingA: return (new Color(0.93f, 0.55f, 0.45f), false);
                case Look.RealBuildingB: return (new Color(0.98f, 0.85f, 0.55f), false);
                case Look.RealBuildingC: return (new Color(0.55f, 0.78f, 0.70f), false);
                case Look.MirrorPillarA: return (new Color(0.25f, 0.55f, 1.00f), true);
                case Look.MirrorPillarB: return (new Color(0.85f, 0.35f, 1.00f), true);
                case Look.LaneLine: return (new Color(1f, 1f, 1f), false);
                default: return (Color.magenta, false);
            }
        }

        /// <summary>Builds the materials in memory. Used by the editor menu and as a fallback in the editor.</summary>
        public static PrototypePalette CreateRuntime()
        {
            var p = CreateInstance<PrototypePalette>();
            int n = System.Enum.GetValues(typeof(Look)).Length;
            p.solid = new Material[n];
            p.ghost = new Material[n];
            for (int i = 0; i < n; i++)
            {
                var (c, glow) = Spec((Look)i);
                p.solid[i] = MakeMaterial(((Look)i) + " solid", c, glow, false);
                p.ghost[i] = MakeMaterial(((Look)i) + " ghost", c, glow, true);
            }
            return p;
        }

        public static Material MakeMaterial(string name, Color c, bool glow, bool ghost)
        {
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard"); // not a URP project: still shows something
            var m = new Material(shader) { name = name };
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Smoothness", glow ? 0.8f : 0.25f);
            if (glow)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", c * 1.6f);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            if (ghost) MakeTransparent(m, GhostAlpha);
            return m;
        }

        /// <summary>URP Lit switched to its transparent mode (what the material inspector does).</summary>
        private static void MakeTransparent(Material m, float alpha)
        {
            var c = m.GetColor("_BaseColor");
            c.a = alpha;
            m.SetColor("_BaseColor", c);
            m.SetColor("_Color", c);
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", 0f);
            m.SetOverrideTag("RenderType", "Transparent");
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            if (m.IsKeywordEnabled("_EMISSION")) m.SetColor("_EmissionColor", m.GetColor("_EmissionColor") * 0.35f);
        }
    }
}
