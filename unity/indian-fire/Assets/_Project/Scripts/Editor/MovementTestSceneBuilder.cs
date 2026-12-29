using Nuvsera.BattleRoyale.CameraRig;
using Nuvsera.BattleRoyale.Core;
using Nuvsera.BattleRoyale.Debugging;
using Nuvsera.BattleRoyale.Input;
using Nuvsera.BattleRoyale.Player;
using Nuvsera.BattleRoyale.UI.Mobile;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace Nuvsera.BattleRoyale.EditorTools
{
    /// <summary>
    /// Menu: Tools ▸ Nuvsera ▸ Build Movement Test Scene.
    /// Creates Assets/_Project/Scenes/Test/MovementTest.unity with a test course (stairs, ramps, a wall to
    /// jump, crouch and prone tunnels, a high ledge, pillars for the camera), the player, the camera and the
    /// full touch HUD, all wired together. Run it again any time to rebuild the scene from scratch.
    /// </summary>
    public static class MovementTestSceneBuilder
    {
        const string Root = "Assets/_Project";
        const string ScenePath = Root + "/Scenes/Test/MovementTest.unity";
        const string SettingsPath = Root + "/Data/Settings/PlayerMovementSettings.asset";
        const string MaterialDir = Root + "/Art/Materials/Test";

        [MenuItem("Tools/Nuvsera/Build Movement Test Scene")]
        public static void Build()
        {
            if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            if (AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath) != null &&
                !EditorUtility.DisplayDialog("Rebuild movement test scene?", $"{ScenePath} already exists and will be replaced.", "Rebuild", "Cancel"))
                return;

            EnsureFolder(Root + "/Data/Settings");
            EnsureFolder(Root + "/Scenes/Test");
            EnsureFolder(MaterialDir);

            var settings = AssetDatabase.LoadAssetAtPath<PlayerMovementSettings>(SettingsPath);
            if (!settings)
            {
                settings = ScriptableObject.CreateInstance<PlayerMovementSettings>();
                AssetDatabase.CreateAsset(settings, SettingsPath);
            }

            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            foreach (var go in scene.GetRootGameObjects())
                if (go.GetComponent<Camera>()) Object.DestroyImmediate(go); // we add our own camera

            var mats = new Materials
            {
                Ground = Mat("Ground", new Color(0.36f, 0.42f, 0.33f)),
                Prop = Mat("Sandstone", new Color(0.80f, 0.62f, 0.42f)),
                Accent = Mat("Saffron", new Color(0.96f, 0.55f, 0.13f)),
                Player = Mat("Player", new Color(0.17f, 0.36f, 0.78f)),
            };

            BuildCourse(mats);
            var player = BuildPlayer(settings, mats.Player);
            var cam = BuildCamera(player);
            BuildEventSystem();
            var controls = BuildHud(player.Motor);

            var collector = player.GetComponent<PlayerInputCollector>();
            SetArray(collector, "sources", new Object[] { controls, player.GetComponent<KeyboardMouseInput>() });

            var boot = new GameObject("Bootstrap");
            boot.AddComponent<FrameRateBootstrap>();
            var overlay = boot.AddComponent<MovementDebugOverlay>();
            Set(overlay, "player", player);

            EditorSceneManager.SaveScene(scene, ScenePath);
            AddToBuildSettings(ScenePath);
            Selection.activeGameObject = player.gameObject;
            EditorGUIUtility.PingObject(cam);
            Debug.Log($"[Nuvsera] Built {ScenePath}. Press Play. Keyboard: WASD, Space, Shift, C, Z, hold right mouse to look (Tab locks the cursor).");
        }

        struct Materials { public Material Ground, Prop, Accent, Player; }

        // --- Test course -------------------------------------------------------------------------

        static void BuildCourse(Materials m)
        {
            var course = new GameObject("TestCourse").transform;
            Box(course, "Ground", new Vector3(0, -0.5f, 0), new Vector3(80, 1, 80), m.Ground);

            // Stairs: 8 steps of 0.25 m (each below the 0.35 m step offset) up to a 2 m platform.
            var stairs = new GameObject("Stairs_0.25m_steps").transform;
            stairs.SetParent(course);
            for (int i = 0; i < 8; i++)
                Box(stairs, $"Step{i + 1}", new Vector3(8, 0.125f + i * 0.125f, 4 + i * 0.4f), new Vector3(3, 0.25f * (i + 1), 0.4f), m.Prop);
            // The top step ends at z = 7; the platform starts there. Jump off its far side to test a 2 m fall.
            Box(course, "Platform_2m_jump_down_test", new Vector3(8, 1f, 9f), new Vector3(6, 2, 4), m.Accent);

            // Ramps: 25° is walkable, 55° is steeper than the slope limit (45°) and should not be climbable.
            Ramp(course, "Ramp_25deg_walkable", new Vector3(-8, 0, 6), 25f, 8f, m.Prop);
            Ramp(course, "Ramp_55deg_too_steep", new Vector3(-13, 0, 6), 55f, 5f, m.Accent);

            // A 0.9 m wall can be jumped (jump height 1.1 m); a 1.4 m box cannot (climbing comes later).
            Box(course, "Wall_0.9m_jumpable", new Vector3(0, 0.45f, 8), new Vector3(4, 0.9f, 0.4f), m.Prop);
            Box(course, "Box_1.4m_too_high", new Vector3(3, 0.7f, 12), new Vector3(2, 1.4f, 2), m.Accent);

            // Crouch tunnel: roof at 1.4 m (crouch 1.2 m fits, standing 1.8 m does not).
            Tunnel(course, "Tunnel_crouch_1.4m", new Vector3(-6, 0, -8), 1.4f, 6f, m);
            // Prone tunnel: roof at 0.8 m (prone 0.6 m fits).
            Tunnel(course, "Tunnel_prone_0.8m", new Vector3(-12, 0, -8), 0.8f, 6f, m);

            // Pillars and a wall next to the spawn, to test camera collision.
            for (int i = 0; i < 4; i++)
                Box(course, $"Pillar{i + 1}", new Vector3(6 + i * 2.5f, 2, -6), new Vector3(0.8f, 4, 0.8f), m.Prop);
            Box(course, "Wall_camera_test", new Vector3(-3, 1.5f, -2.5f), new Vector3(0.4f, 3, 5), m.Prop);
        }

        static Transform Box(Transform parent, string name, Vector3 pos, Vector3 size, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            go.isStatic = true;
            return go.transform;
        }

        static void Ramp(Transform parent, string name, Vector3 foot, float angle, float length, Material mat)
        {
            float rad = angle * Mathf.Deg2Rad;
            var centre = foot + new Vector3(0, Mathf.Sin(rad) * length * 0.5f, Mathf.Cos(rad) * length * 0.5f);
            var t = Box(parent, name, centre, new Vector3(3, 0.2f, length), mat);
            t.localRotation = Quaternion.Euler(-angle, 0, 0);
        }

        static void Tunnel(Transform parent, string name, Vector3 entrance, float clearance, float length, Materials m)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = entrance;
            Box(t, "WallL", new Vector3(-1.2f, clearance * 0.5f + 0.3f, length * 0.5f), new Vector3(0.4f, clearance + 0.6f, length), m.Prop);
            Box(t, "WallR", new Vector3(1.2f, clearance * 0.5f + 0.3f, length * 0.5f), new Vector3(0.4f, clearance + 0.6f, length), m.Prop);
            Box(t, "Roof", new Vector3(0, clearance + 0.3f, length * 0.5f), new Vector3(2.8f, 0.6f, length), m.Accent);
        }

        // --- Player and camera -------------------------------------------------------------------

        static PlayerController BuildPlayer(PlayerMovementSettings settings, Material mat)
        {
            var root = new GameObject("Player");
            root.transform.position = new Vector3(0, 0.05f, 0);
            root.AddComponent<CharacterController>();
            var motor = root.AddComponent<PlayerMotor>();
            Set(motor, "settings", settings);
            root.AddComponent<PlayerInputCollector>();
            root.AddComponent<KeyboardMouseInput>();

            var visual = new GameObject("Visual").transform;
            visual.SetParent(root.transform, false);
            var body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "Body_placeholder";
            Object.DestroyImmediate(body.GetComponent<Collider>()); // the CharacterController is the only collider
            body.transform.SetParent(visual, false);
            body.GetComponent<Renderer>().sharedMaterial = mat;
            var placeholder = visual.gameObject.AddComponent<StancePlaceholderVisual>();
            Set(placeholder, "motor", motor);
            Set(placeholder, "body", body.transform);

            var controller = root.AddComponent<PlayerController>();
            Set(controller, "input", root.GetComponent<PlayerInputCollector>());
            Set(controller, "visual", visual);
            return controller;
        }

        static Camera BuildCamera(PlayerController player)
        {
            var go = new GameObject("Main Camera") { tag = "MainCamera" };
            var cam = go.AddComponent<Camera>();
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 600f;
            go.AddComponent<AudioListener>();
            go.transform.position = player.transform.position + new Vector3(0.55f, 1.6f, -3.2f);
            var rig = go.AddComponent<ThirdPersonCamera>();
            Set(rig, "player", player);
            return cam;
        }

        static void BuildEventSystem()
        {
            var go = new GameObject("EventSystem");
            go.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
            go.AddComponent<InputSystemUIInputModule>();
#else
            go.AddComponent<StandaloneInputModule>();
#endif
        }

        // --- Touch HUD ---------------------------------------------------------------------------

        static MobileControls BuildHud(PlayerMotor motor)
        {
            var canvasGo = new GameObject("MobileControls", typeof(RectTransform));
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 10;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.matchWidthOrHeight = 1f; // landscape phones vary in width; keep buttons the same height
            canvasGo.AddComponent<GraphicRaycaster>();
            var rt = (RectTransform)canvasGo.transform;

            var knob = AssetDatabase.GetBuiltinExtraResource<Sprite>("UI/Skin/Knob.psd");
            var font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");

            // Order matters: later children are drawn on top and get touches first.
            var lookGo = Panel(rt, "LookArea", new Vector2(0.4f, 0f), Vector2.one);
            var look = lookGo.AddComponent<TouchLookArea>();

            var areaGo = Panel(rt, "JoystickArea", Vector2.zero, new Vector2(0.4f, 0.75f));
            var bg = Circle((RectTransform)areaGo.transform, "Background", 240, new Color(1, 1, 1, 0.3f), knob);
            bg.anchoredPosition = new Vector2(-120, -170); // resting place: lower left
            var group = bg.gameObject.AddComponent<CanvasGroup>();
            group.blocksRaycasts = false;
            var knobRt = Circle(bg, "Knob", 110, new Color(1, 1, 1, 0.85f), knob);
            var lockRt = Circle(bg, "SprintLock", 90, new Color(1f, 0.78f, 0.25f, 0.9f), knob);
            lockRt.anchoredPosition = new Vector2(0, 110 * 1.7f);
            Label(lockRt, "SPRINT", font, 20);
            lockRt.gameObject.SetActive(false);
            var joystick = areaGo.AddComponent<MobileJoystick>();
            Set(joystick, "background", bg);
            Set(joystick, "knob", knobRt);
            Set(joystick, "sprintLockIndicator", lockRt.gameObject);
            Set(joystick, "visualGroup", group);

            var buttons = new[]
            {
                Button(rt, "Jump", InputButtons.Jump, MobileButton.Mode.Tap, new Vector2(-170, 190), 170, knob, font),
                Button(rt, "Crouch", InputButtons.Crouch, MobileButton.Mode.Tap, new Vector2(-380, 110), 120, knob, font),
                Button(rt, "Prone", InputButtons.Prone, MobileButton.Mode.Tap, new Vector2(-540, 90), 110, knob, font),
                Button(rt, "Sprint", InputButtons.Sprint, MobileButton.Mode.Toggle, new Vector2(-170, 400), 110, knob, font),
            };

            var controls = canvasGo.AddComponent<MobileControls>();
            Set(controls, "joystick", joystick);
            Set(controls, "lookArea", look);
            Set(controls, "motor", motor);
            SetArray(controls, "buttons", buttons);
            return controls;
        }

        /// <summary>An invisible full-size touch area between the given anchors.</summary>
        static GameObject Panel(RectTransform parent, string name, Vector2 min, Vector2 max)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var r = (RectTransform)go.transform;
            r.SetParent(parent, false);
            r.anchorMin = min;
            r.anchorMax = max;
            r.offsetMin = r.offsetMax = Vector2.zero;
            r.pivot = new Vector2(0.5f, 0.5f);
            var img = go.AddComponent<Image>();
            img.color = new Color(0, 0, 0, 0); // invisible but still receives touches
            return go;
        }

        static RectTransform Circle(RectTransform parent, string name, float size, Color color, Sprite sprite)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var r = (RectTransform)go.transform;
            r.SetParent(parent, false);
            r.anchorMin = r.anchorMax = r.pivot = new Vector2(0.5f, 0.5f);
            r.sizeDelta = new Vector2(size, size);
            var img = go.AddComponent<Image>();
            img.sprite = sprite;
            img.color = color;
            img.raycastTarget = false;
            return r;
        }

        static MobileButton Button(RectTransform parent, string name, InputButtons b, MobileButton.Mode mode, Vector2 fromBottomRight, float size, Sprite sprite, Font font)
        {
            var r = Circle(parent, name, size, new Color(1, 1, 1, 0.35f), sprite);
            r.anchorMin = r.anchorMax = new Vector2(1, 0);
            r.anchoredPosition = fromBottomRight;
            r.GetComponent<Image>().raycastTarget = true;
            Label(r, name.ToUpperInvariant(), font, Mathf.RoundToInt(size * 0.18f));
            var btn = r.gameObject.AddComponent<MobileButton>();
            Set(btn, "button", (int)b);
            Set(btn, "mode", (int)mode);
            Set(btn, "graphic", r.GetComponent<Image>());
            return btn;
        }

        static void Label(RectTransform parent, string text, Font font, int size)
        {
            var go = new GameObject("Label", typeof(RectTransform));
            var r = (RectTransform)go.transform;
            r.SetParent(parent, false);
            r.anchorMin = Vector2.zero;
            r.anchorMax = Vector2.one;
            r.offsetMin = r.offsetMax = Vector2.zero;
            var t = go.AddComponent<Text>();
            t.text = text;
            t.font = font;
            t.fontSize = size;
            t.fontStyle = FontStyle.Bold;
            t.alignment = TextAnchor.MiddleCenter;
            t.color = new Color(0.05f, 0.07f, 0.12f, 0.9f);
            t.raycastTarget = false;
        }

        // --- Helpers -----------------------------------------------------------------------------

        static Material Mat(string name, Color color)
        {
            string path = $"{MaterialDir}/{name}.mat";
            var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (mat) return mat;
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            mat = new Material(shader) { name = name };
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", color);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", color);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0.15f);
            mat.enableInstancing = true; // GPU instancing: many identical props, few draw calls
            AssetDatabase.CreateAsset(mat, path);
            return mat;
        }

        /// <summary>Sets a private [SerializeField] the same way the Inspector does (and marks it saved).</summary>
        static void Set(Object target, string field, Object value)
        {
            var so = new SerializedObject(target);
            var p = so.FindProperty(field) ?? throw new System.ArgumentException($"{target.GetType().Name} has no field '{field}'");
            p.objectReferenceValue = value;
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        static void Set(Object target, string field, int value)
        {
            var so = new SerializedObject(target);
            var p = so.FindProperty(field) ?? throw new System.ArgumentException($"{target.GetType().Name} has no field '{field}'");
            p.intValue = value; // for enums this is the raw value, which [Flags] enums need
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        static void SetArray(Object target, string field, Object[] values)
        {
            var so = new SerializedObject(target);
            var p = so.FindProperty(field) ?? throw new System.ArgumentException($"{target.GetType().Name} has no field '{field}'");
            p.arraySize = values.Length;
            for (int i = 0; i < values.Length; i++) p.GetArrayElementAtIndex(i).objectReferenceValue = values[i];
            so.ApplyModifiedPropertiesWithoutUndo();
        }

        static void EnsureFolder(string path)
        {
            if (AssetDatabase.IsValidFolder(path)) return;
            int slash = path.LastIndexOf('/');
            string parent = path.Substring(0, slash);
            EnsureFolder(parent);
            AssetDatabase.CreateFolder(parent, path.Substring(slash + 1));
        }

        static void AddToBuildSettings(string path)
        {
            var list = new System.Collections.Generic.List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            foreach (var s in list) if (s.path == path) return;
            list.Add(new EditorBuildSettingsScene(path, true));
            EditorBuildSettings.scenes = list.ToArray();
        }
    }
}
