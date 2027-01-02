using System;
using System.Collections.Generic;
using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// Reuses GameObjects instead of creating and destroying them, so an endless run makes no garbage
    /// and no hitches. Objects are grouped by an int key (for example obstacle kind and world).
    /// </summary>
    public sealed class ObjectPool
    {
        private readonly Dictionary<int, Stack<GameObject>> _free = new Dictionary<int, Stack<GameObject>>();
        private readonly Transform _root;

        public ObjectPool(Transform root) => _root = root;

        public int Created { get; private set; }

        public GameObject Get(int key, Func<GameObject> create)
        {
            if (_free.TryGetValue(key, out var stack) && stack.Count > 0)
            {
                var go = stack.Pop();
                go.SetActive(true);
                return go;
            }
            Created++;
            var made = create();
            made.transform.SetParent(_root, false);
            return made;
        }

        public void Release(int key, GameObject go)
        {
            go.SetActive(false);
            if (!_free.TryGetValue(key, out var stack))
            {
                stack = new Stack<GameObject>();
                _free[key] = stack;
            }
            stack.Push(go);
        }

        /// <summary>Makes a primitive without its collider: the simulation does all collision checks.</summary>
        public static GameObject Primitive(PrimitiveType type, string name)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            var col = go.GetComponent<Collider>();
            if (col != null) UnityEngine.Object.Destroy(col);
            return go;
        }
    }
}
