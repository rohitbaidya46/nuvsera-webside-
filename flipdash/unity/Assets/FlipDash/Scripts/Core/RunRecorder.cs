using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;

namespace FlipDash.Core
{
    /// <summary>
    /// Every command with the step it was applied on. With the seed this is enough to replay the
    /// whole run, which is how the server will check scores (Phase 5).
    /// </summary>
    public sealed class RunRecorder
    {
        private readonly List<int> _ticks = new List<int>();
        private readonly List<Command> _commands = new List<Command>();

        public int Count => _ticks.Count;

        public void Record(int tick, Command c)
        {
            _ticks.Add(tick);
            _commands.Add(c);
        }

        public int TickAt(int i) => _ticks[i];
        public Command CommandAt(int i) => _commands[i];

        /// <summary>The log as bytes: per entry the tick (4 bytes, little-endian) then the command (1 byte).</summary>
        public byte[] ToBytes()
        {
            var bytes = new byte[Count * 5];
            for (int i = 0; i < Count; i++)
            {
                int t = _ticks[i];
                bytes[i * 5] = (byte)t;
                bytes[i * 5 + 1] = (byte)(t >> 8);
                bytes[i * 5 + 2] = (byte)(t >> 16);
                bytes[i * 5 + 3] = (byte)(t >> 24);
                bytes[i * 5 + 4] = (byte)_commands[i];
            }
            return bytes;
        }

        /// <summary>SHA-256 of <see cref="ToBytes"/>, as lowercase hex.</summary>
        public string HashHex()
        {
            using (var sha = SHA256.Create())
            {
                var hash = sha.ComputeHash(ToBytes());
                var sb = new StringBuilder(64);
                foreach (var b in hash) sb.Append(b.ToString("x2"));
                return sb.ToString();
            }
        }
    }

    public struct RunSummary
    {
        public uint Seed;
        public int Ticks;
        public float Distance;
        public int Coins;
        public int Shards;
        public int Hits;
        public long Score;
        public int Inputs;
        public string InputsHash;
    }
}
