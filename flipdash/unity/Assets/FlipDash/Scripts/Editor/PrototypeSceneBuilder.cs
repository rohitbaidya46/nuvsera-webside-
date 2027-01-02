using System.IO;
using System.Linq;
using FlipDash.Game;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace FlipDash.EditorTools
{
    /// <summary>
    /// "Flip Dash > Create Prototype Scene": makes the palette materials as assets, builds
    /// Assets/FlipDash/Scenes/Prototype.unity with the camera, the light and the RunnerGame script, and
    /// puts the scene first in the build list. Safe to run again: it rebuilds everything it made.
    /// </summary>
    public static class PrototypeSceneBuilder
    {
        private const string Root = "Assets/FlipDash";
        private const string MaterialsDir = Root + "/Art/Prototype/Materials";
        private const string PalettePath = Root + "/Art/Prototype/PrototypePalette.asset";
        private const string ScenePath = Root + "/Scenes/Prototype.unity";

        [MenuItem("Flip Dash/Create Prototype Scene")]
        public static void Build()
        {
            if (GraphicsSettings.currentRenderPipeline == null)
            {
                if (!EditorUtility.DisplayDialog("Flip Dash",
                        "This project is not using URP. Create the project from the \"Universal 3D\" template (see flipdash/README.md), " +
                        "or the prototype will fall back to built-in shaders.", "Continue anyway", "Cancel"))
                    return;
            }

            Directory.CreateDirectory(MaterialsDir);
            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));

            var palette = BuildPalette();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            var cam = camGo.AddComponent<Camera>();
            camGo.AddComponent<AudioListener>();
            camGo.transform.position = new Vector3(0f, 4.4f, -7.2f);

            var sunGo = new GameObject("Sun");
            var sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sunGo.transform.rotation = Quaternion.Euler(48f, -35f, 0f);

            var game = new GameObject("Flip Dash").AddComponent<RunnerGame>();
            game.palette = palette;
            game.mainCamera = cam;
            game.sun = sun;

            EditorSceneManager.SaveScene(scene, ScenePath);

            var scenes = EditorBuildSettings.scenes.Where(s => s.path != ScenePath).ToList();
            scenes.Insert(0, new EditorBuildSettingsScene(ScenePath, true));
            EditorBuildSettings.scenes = scenes.ToArray();

            AssetDatabase.SaveAssets();
            Debug.Log("Flip Dash: prototype scene created at " + ScenePath + ". Press Play.");
        }

        private static PrototypePalette BuildPalette()
        {
            var palette = AssetDatabase.LoadAssetAtPath<PrototypePalette>(PalettePath);
            if (palette == null)
            {
                palette = ScriptableObject.CreateInstance<PrototypePalette>();
                AssetDatabase.CreateAsset(palette, PalettePath);
            }
            var looks = (Look[])System.Enum.GetValues(typeof(Look));
            palette.solid = new Material[looks.Length];
            palette.ghost = new Material[looks.Length];
            foreach (var look in looks)
            {
                var (color, glow) = PrototypePalette.Spec(look);
                palette.solid[(int)look] = SaveMaterial(PrototypePalette.MakeMaterial(look + " solid", color, glow, false), look + "_Solid");
                palette.ghost[(int)look] = SaveMaterial(PrototypePalette.MakeMaterial(look + " ghost", color, glow, true), look + "_Ghost");
            }
            EditorUtility.SetDirty(palette);
            return palette;
        }

        private static Material SaveMaterial(Material m, string file)
        {
            string path = MaterialsDir + "/" + file + ".mat";
            var existing = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (existing != null)
            {
                existing.shader = m.shader;
                existing.CopyPropertiesFromMaterial(m);
                existing.shaderKeywords = m.shaderKeywords;
                existing.renderQueue = m.renderQueue;
                existing.SetOverrideTag("RenderType", m.GetTag("RenderType", false));
                EditorUtility.SetDirty(existing);
                return existing;
            }
            AssetDatabase.CreateAsset(m, path);
            return m;
        }
    }
}
