using System.Collections.Generic;
using FlipDash.Core;
using UnityEngine;
using UnityEngine.Rendering;

namespace FlipDash.Game
{
    /// <summary>
    /// Shows the simulated track. Objects are spawned ahead of the runner from pools and recycled
    /// behind it. The current world is drawn solid; the other world's obstacles and pickups are drawn
    /// as faint ghosts, so you can see what a flip would give you. Floors and buildings belong to one
    /// world each and only the current world's are shown.
    /// </summary>
    public sealed class TrackView
    {
        private const float ViewAhead = 170f;
        private const float ViewBehind = 15f;
        private const float FloorTile = 40f;
        private const float DecorStep = 14f;

        private sealed class Spawned
        {
            public GameObject Go;
            public int PoolKey;
            public World World;
            public Look Look;
            public Renderer[] Renderers;
            public bool Pickup;
            public int Id;
            public float End;
        }

        private readonly PrototypePalette _palette;
        private readonly ObjectPool _pool;
        private readonly Transform _root;
        private readonly Dictionary<int, Spawned> _obstacles = new Dictionary<int, Spawned>();
        private readonly Dictionary<int, Spawned> _pickups = new Dictionary<int, Spawned>();
        private readonly Dictionary<long, Spawned> _floors = new Dictionary<long, Spawned>();
        private readonly Dictionary<long, Spawned> _decor = new Dictionary<long, Spawned>();
        private readonly List<int> _tmpIds = new List<int>();
        private readonly List<long> _tmpKeys = new List<long>();
        private RunSimulation _sim;
        private World _shownWorld;

        public TrackView(PrototypePalette palette, Transform parent)
        {
            _palette = palette;
            _root = new GameObject("Track").transform;
            _root.SetParent(parent, false);
            _pool = new ObjectPool(_root);
        }

        public int PooledObjects => _pool.Created;

        /// <summary>Starts showing a new run (recycles everything from the last one).</summary>
        public void Reset(RunSimulation sim)
        {
            ReleaseAll(_obstacles);
            ReleaseAll(_pickups);
            ReleaseAll(_floors);
            ReleaseAll(_decor);
            _sim = sim;
            _shownWorld = sim.World;
        }

        public void Sync(float playerZ, float time)
        {
            var world = _sim.World;
            bool flipped = world != _shownWorld;
            _shownWorld = world;
            float from = playerZ - ViewBehind, to = playerZ + ViewAhead;

            // Obstacles.
            foreach (var o in _sim.Track.Obstacles)
            {
                if (o.Z > to) break;
                if (o.End < from || _obstacles.ContainsKey(o.Id)) continue;
                _obstacles[o.Id] = SpawnObstacle(o);
            }
            Recycle(_obstacles, from, id => false);

            // Pickups (hidden once collected).
            foreach (var p in _sim.Track.Pickups)
            {
                if (p.Z > to || p.Z < from || _pickups.ContainsKey(p.Id) || _sim.Collected.Contains(p.Id)) continue;
                _pickups[p.Id] = SpawnPickup(p);
            }
            Recycle(_pickups, from, id => _sim.Collected.Contains(id));
            foreach (var s in _pickups.Values)
                s.Go.transform.localRotation = Quaternion.Euler(s.Look == Look.Coin ? 90f : 45f, time * 180f, 0f);

            // Floors and buildings: one set per world, only the current one shown.
            SyncTiles(_floors, FloorTile, from, to, world, SpawnFloor);
            SyncTiles(_decor, DecorStep, from, to, world, SpawnDecor);

            if (flipped) Restyle();
        }

        private void Restyle()
        {
            foreach (var s in _obstacles.Values) Style(s);
            foreach (var s in _pickups.Values) Style(s);
        }

        private void Style(Spawned s)
        {
            bool current = s.World == _shownWorld;
            var mat = current ? _palette.Solid(s.Look) : _palette.Ghost(s.Look);
            foreach (var r in s.Renderers)
            {
                r.sharedMaterial = mat;
                r.shadowCastingMode = current ? ShadowCastingMode.On : ShadowCastingMode.Off;
            }
        }

        private Spawned SpawnObstacle(Obstacle o)
        {
            var t = _sim.Tuning;
            float width = o.AllLanes ? t.LaneWidth * t.LaneCount + 0.2f : t.LaneWidth * 0.88f;
            float x = o.AllLanes ? 0f : t.LaneX(o.Lane);
            Look look;
            float y0, y1;
            switch (o.Kind)
            {
                case ObstacleKind.Barrier: look = o.World == World.Real ? Look.RealBarrier : Look.MirrorBarrier; y0 = 0f; y1 = 1.0f; break;
                case ObstacleKind.Bar: look = o.World == World.Real ? Look.RealBar : Look.MirrorBar; y0 = 1.1f; y1 = 2.6f; break;
                case ObstacleKind.Block: look = o.World == World.Real ? Look.RealBlock : Look.MirrorBlock; y0 = 0f; y1 = 3.6f; break;
                case ObstacleKind.Wall: look = Look.RealWall; y0 = 0f; y1 = 4f; break;
                default: look = Look.MirrorGap; y0 = 0.01f; y1 = 0.06f; break; // a dark hole on the light platform
            }
            int key = (int)look;
            var go = _pool.Get(key, () => ObjectPool.Primitive(PrimitiveType.Cube, look.ToString()));
            go.transform.localPosition = new Vector3(x, (y0 + y1) * 0.5f, o.Z + o.Length * 0.5f);
            go.transform.localScale = new Vector3(width, y1 - y0, o.Length);
            go.transform.localRotation = Quaternion.identity;
            var s = new Spawned { Go = go, PoolKey = key, World = o.World, Look = look, Renderers = go.GetComponentsInChildren<Renderer>(), Id = o.Id, End = o.End };
            Style(s);
            return s;
        }

        private Spawned SpawnPickup(Pickup p)
        {
            var look = p.Kind == PickupKind.Coin ? Look.Coin : p.Kind == PickupKind.Shard ? Look.Shard : Look.EnergyOrb;
            int key = 100 + (int)look;
            var go = _pool.Get(key, () =>
            {
                var g = p.Kind == PickupKind.Coin ? ObjectPool.Primitive(PrimitiveType.Cylinder, "Coin")
                    : p.Kind == PickupKind.Shard ? ObjectPool.Primitive(PrimitiveType.Cube, "Star Shard")
                    : ObjectPool.Primitive(PrimitiveType.Sphere, "Energy Orb");
                g.transform.localScale = p.Kind == PickupKind.Coin ? new Vector3(0.6f, 0.05f, 0.6f)
                    : p.Kind == PickupKind.Shard ? new Vector3(0.4f, 0.4f, 0.4f)
                    : new Vector3(0.7f, 0.7f, 0.7f);
                return g;
            });
            go.transform.localPosition = new Vector3(_sim.Tuning.LaneX(p.Lane), p.Y, p.Z);
            var s = new Spawned { Go = go, PoolKey = key, World = p.World, Look = look, Renderers = go.GetComponentsInChildren<Renderer>(), Pickup = true, Id = p.Id, End = p.Z };
            Style(s);
            return s;
        }

        private static readonly Look[] RealDecor = { Look.RealBuildingA, Look.RealBuildingB, Look.RealBuildingC };
        private static readonly Look[] MirrorDecor = { Look.MirrorPillarA, Look.MirrorPillarB };

        private delegate Spawned TileFactory(long index, World world);

        private void SyncTiles(Dictionary<long, Spawned> tiles, float step, float from, float to, World world, TileFactory make)
        {
            long first = (long)Mathf.Floor(from / step), last = (long)Mathf.Floor(to / step);
            _tmpKeys.Clear();
            foreach (var kv in tiles)
            {
                long index = kv.Key >> 1;
                bool sameWorld = (World)(kv.Key & 1) == world;
                if (!sameWorld || index < first || index > last) _tmpKeys.Add(kv.Key);
            }
            foreach (var k in _tmpKeys)
            {
                _pool.Release(tiles[k].PoolKey, tiles[k].Go);
                tiles.Remove(k);
            }
            for (long i = first; i <= last; i++)
            {
                long key = (i << 1) | (long)world;
                if (!tiles.ContainsKey(key)) tiles[key] = make(i, world);
            }
        }

        private Spawned SpawnFloor(long index, World world)
        {
            var look = world == World.Real ? Look.RealFloor : Look.MirrorFloor;
            int key = 200 + (int)look;
            var go = _pool.Get(key, () =>
            {
                var g = ObjectPool.Primitive(PrimitiveType.Cube, look.ToString());
                g.GetComponent<Renderer>().sharedMaterial = _palette.Solid(look);
                // Lane lines, so the three lanes are easy to read.
                for (int l = 0; l < 2; l++)
                {
                    var line = ObjectPool.Primitive(PrimitiveType.Cube, "Lane line");
                    line.transform.SetParent(g.transform, false);
                    line.transform.localScale = new Vector3(0.012f, 1.05f, 1f);
                    line.transform.localPosition = new Vector3(l == 0 ? -1f / 6f : 1f / 6f, 0f, 0f);
                    var r = line.GetComponent<Renderer>();
                    r.sharedMaterial = _palette.Ghost(Look.LaneLine);
                    r.shadowCastingMode = ShadowCastingMode.Off;
                }
                return g;
            });
            float width = _sim.Tuning.LaneWidth * _sim.Tuning.LaneCount;
            go.transform.localPosition = new Vector3(0f, -0.05f, (index + 0.5f) * FloorTile);
            go.transform.localScale = new Vector3(width, 0.1f, FloorTile);
            return new Spawned { Go = go, PoolKey = key, World = world, Look = look };
        }

        private Spawned SpawnDecor(long index, World world)
        {
            // Buildings come from a hash of the tile index, so they are the same every time you pass.
            uint h = (uint)(index * 2654435761L) ^ (uint)world * 0x9E3779B9u;
            var looks = world == World.Real ? RealDecor : MirrorDecor;
            var look = looks[h % (uint)looks.Length];
            int key = 300 + (int)look;
            var go = _pool.Get(key, () =>
            {
                var g = new GameObject(look.ToString());
                for (int side = 0; side < 2; side++)
                {
                    var b = ObjectPool.Primitive(PrimitiveType.Cube, side == 0 ? "Left" : "Right");
                    b.transform.SetParent(g.transform, false);
                    b.GetComponent<Renderer>().sharedMaterial = _palette.Solid(look);
                }
                return g;
            });
            float height = world == World.Real ? 5f + (h >> 8) % 9 : 3f + (h >> 8) % 14;
            float width = world == World.Real ? 6f : 1.5f;
            go.transform.localPosition = new Vector3(0f, 0f, (index + 0.5f) * DecorStep);
            for (int side = 0; side < 2; side++)
            {
                var b = go.transform.GetChild(side);
                float x = (side == 0 ? -1f : 1f) * (_sim.Tuning.LaneWidth * 1.5f + 2.5f + width * 0.5f);
                b.localPosition = new Vector3(x, height * 0.5f, 0f);
                b.localScale = new Vector3(width, height, DecorStep * (world == World.Real ? 0.85f : 0.3f));
            }
            return new Spawned { Go = go, PoolKey = key, World = world, Look = look };
        }

        private void Recycle(Dictionary<int, Spawned> map, float from, System.Func<int, bool> gone)
        {
            _tmpIds.Clear();
            foreach (var kv in map)
                if (kv.Value.End < from || gone(kv.Key)) _tmpIds.Add(kv.Key);
            foreach (var id in _tmpIds)
            {
                _pool.Release(map[id].PoolKey, map[id].Go);
                map.Remove(id);
            }
        }

        private void ReleaseAll<TKey>(Dictionary<TKey, Spawned> map)
        {
            foreach (var s in map.Values) _pool.Release(s.PoolKey, s.Go);
            map.Clear();
        }
    }
}
