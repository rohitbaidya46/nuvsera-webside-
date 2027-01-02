// Flip Dash core: plain C# with no UnityEngine references, so the same code runs in the game,
// in the unit tests (dotnet test) and later on the server that checks submitted runs.
namespace FlipDash.Core
{
    /// <summary>
    /// Seeded random numbers (xoshiro128**, seeded with SplitMix32). Written out by hand instead of
    /// System.Random because System.Random's sequence is not guaranteed to be the same on Mono,
    /// IL2CPP and .NET, and the server must rebuild exactly the same track from the run's seed.
    /// </summary>
    public sealed class Rng
    {
        private uint _s0, _s1, _s2, _s3;

        public Rng(uint seed)
        {
            uint x = seed;
            _s0 = SplitMix(ref x);
            _s1 = SplitMix(ref x);
            _s2 = SplitMix(ref x);
            _s3 = SplitMix(ref x);
            if ((_s0 | _s1 | _s2 | _s3) == 0) _s0 = 1; // the all-zero state never changes
        }

        private static uint SplitMix(ref uint x)
        {
            unchecked
            {
                x += 0x9E3779B9u;
                uint z = x;
                z = (z ^ (z >> 16)) * 0x85EBCA6Bu;
                z = (z ^ (z >> 13)) * 0xC2B2AE35u;
                return z ^ (z >> 16);
            }
        }

        private static uint Rotl(uint v, int k) => (v << k) | (v >> (32 - k));

        public uint NextUInt()
        {
            unchecked
            {
                uint result = Rotl(_s1 * 5u, 7) * 9u;
                uint t = _s1 << 9;
                _s2 ^= _s0;
                _s3 ^= _s1;
                _s1 ^= _s2;
                _s0 ^= _s3;
                _s2 ^= t;
                _s3 = Rotl(_s3, 11);
                return result;
            }
        }

        /// <summary>A float in [0, 1) with 24 random bits.</summary>
        public float NextFloat() => (NextUInt() >> 8) * (1f / 16777216f);

        /// <summary>An int in [min, maxExclusive).</summary>
        public int Range(int min, int maxExclusive)
        {
            uint span = (uint)(maxExclusive - min);
            return span == 0 ? min : min + (int)(NextUInt() % span);
        }

        public float Range(float min, float max) => min + (max - min) * NextFloat();

        public bool Chance(float p) => NextFloat() < p;
    }
}
