using UnityEngine;

namespace Nuvsera.BattleRoyale.Core
{
    public enum DeviceTier : byte { Low = 0, Mid = 1, High = 2 }

    /// <summary>
    /// Rough device class from RAM and CPU cores, used for the default graphics preset and frame-rate cap.
    /// Matchmaking will use the same tier later, so players on 2 GB phones aren't matched only against
    /// 120 FPS devices. The player can always override the preset in settings.
    /// </summary>
    public static class DeviceTiers
    {
        public static DeviceTier Detect()
        {
            int ramMb = SystemInfo.systemMemorySize;
            int cores = SystemInfo.processorCount;
            if (ramMb <= 3072 || cores <= 4) return DeviceTier.Low;   // 2–3 GB phones
            if (ramMb <= 6144) return DeviceTier.Mid;                  // 4–6 GB
            return DeviceTier.High;
        }
    }
}
