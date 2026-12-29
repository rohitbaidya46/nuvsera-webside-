using UnityEngine;

namespace Nuvsera.BattleRoyale.Core
{
    /// <summary>
    /// Sets the frame-rate cap and screen behaviour at start-up. Put one in the first scene.
    ///  - Low-end phones (2–3 GB RAM): 30 FPS. A stable 30 feels better and heats the phone less than a
    ///    jumpy 40–50.
    ///  - Mid: 60 FPS. High: 60 by default, 90/120 when the player picks it and the screen supports it.
    /// VSync is turned off because on mobile Application.targetFrameRate does the pacing.
    /// </summary>
    public sealed class FrameRateBootstrap : MonoBehaviour
    {
        public const string PrefKey = "settings.fpsCap";

        [Tooltip("Leave 0 to choose automatically from the device tier.")]
        [SerializeField] int overrideFps;
        [SerializeField] bool keepScreenOn = true;

        public static DeviceTier Tier { get; private set; }

        void Awake()
        {
            Tier = DeviceTiers.Detect();
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = ChooseFps();
            if (keepScreenOn) Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Debug.Log($"[Boot] Device tier {Tier} ({SystemInfo.systemMemorySize} MB, {SystemInfo.processorCount} cores, {SystemInfo.graphicsDeviceName}); FPS cap {Application.targetFrameRate}");
        }

        int ChooseFps()
        {
            if (overrideFps > 0) return overrideFps;
            int saved = PlayerPrefs.GetInt(PrefKey, 0);
            if (saved > 0) return Mathf.Min(saved, MaxSupportedFps());
            return Tier == DeviceTier.Low ? 30 : 60;
        }

        /// <summary>The screen's refresh rate, so a 120 FPS setting isn't wasted on a 60 Hz screen.</summary>
        public static int MaxSupportedFps()
        {
#if UNITY_2022_2_OR_NEWER
            double hz = Screen.currentResolution.refreshRateRatio.value;
#else
            double hz = Screen.currentResolution.refreshRate;
#endif
            return hz > 1 ? Mathf.RoundToInt((float)hz) : 60;
        }

        /// <summary>Called by the settings screen when the player picks a frame-rate cap.</summary>
        public static void SetFpsCap(int fps)
        {
            fps = Mathf.Clamp(fps, 30, MaxSupportedFps());
            PlayerPrefs.SetInt(PrefKey, fps);
            PlayerPrefs.Save();
            Application.targetFrameRate = fps;
        }
    }
}
