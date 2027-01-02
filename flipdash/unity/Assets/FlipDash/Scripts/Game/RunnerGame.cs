using FlipDash.Core;
using UnityEngine;

namespace FlipDash.Game
{
    /// <summary>
    /// The prototype's one scene script. It owns the simulation and runs it at a fixed 60 steps a
    /// second (separate from the frame rate, so runs replay the same on every device), feeds it input,
    /// and draws the result with interpolation between steps.
    ///
    /// Setup: put it on an empty GameObject with the Main Camera and the Directional Light assigned
    /// (the "Flip Dash > Create Prototype Scene" menu does this for you).
    /// </summary>
    public sealed class RunnerGame : MonoBehaviour
    {
        public enum State { Title, Running, Paused, Over }

        [Tooltip("Made by the scene builder. If empty in the editor, materials are created at start.")]
        public PrototypePalette palette;
        public Camera mainCamera;
        public Light sun;

        [Tooltip("0 = a new random seed each run. Phase 5 takes the seed from the server.")]
        public uint fixedSeed;

        [Tooltip("Lets the bot play, for testing tracks and for the title screen.")]
        public bool autoPilot;

        private const int MaxStepsPerFrame = 6;
        private const string BestKey = "FlipDash.BestDistance";

        private RunSimulation _sim;
        private AutoPilot _pilot;
        private InputRouter _input;
        private TrackView _track;
        private PlayerView _player;
        private ChaserView _chaser;
        private CameraRig _camera;
        private WorldLook _look;
        private readonly PrototypeHud _hud = new PrototypeHud();

        private State _state = State.Title;
        private float _accumulator;
        private Vector3 _prevPos, _pos;
        private long _best;
        private float _frameDt;

        public State CurrentState => _state;

        private void Awake()
        {
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            if (palette == null) palette = PrototypePalette.CreateRuntime();
            if (mainCamera == null) mainCamera = Camera.main;

            _input = new InputRouter();
            _track = new TrackView(palette, transform);
            _player = new PlayerView(palette, transform);
            _chaser = new ChaserView(palette, transform);
            _camera = new CameraRig(mainCamera);
            _look = new WorldLook(mainCamera, sun);
            // Only a local record for now. Leaderboards will use server-checked runs only (Phase 5).
            _best = PlayerPrefs.GetInt(BestKey, 0);

            NewRun(attract: true);
        }

        private void OnEnable() => _input.Enable();
        private void OnDisable() => _input.Disable();

        private void OnApplicationPause(bool paused)
        {
            if (paused && _state == State.Running) _state = State.Paused;
        }

        private void NewRun(bool attract)
        {
            uint seed = fixedSeed != 0 ? fixedSeed : (uint)Random.Range(1, int.MaxValue);
            _sim = new RunSimulation(seed);
            _pilot = attract || autoPilot ? new AutoPilot(_sim) : null;
            _track.Reset(_sim);
            _accumulator = 0f;
            _pos = _prevPos = Position();
            _state = attract ? State.Title : State.Running;
        }

        private Vector3 Position() => new Vector3(_sim.Motor.X, _sim.Motor.Y, _sim.Motor.Z);

        private void Update()
        {
            _frameDt = Mathf.Min(Time.unscaledDeltaTime, 0.1f);
            var commands = _input.Poll();

            switch (_state)
            {
                case State.Title:
                    // The bot runs in the background of the title screen.
                    Simulate(_frameDt);
                    if (_input.StartPressed) NewRun(attract: false);
                    else if (_sim.IsOver) NewRun(attract: true);
                    break;
                case State.Running:
                    if (_input.PausePressed)
                    {
                        _state = State.Paused;
                        break;
                    }
                    foreach (var c in commands) _sim.Send(c);
                    Simulate(_frameDt);
                    if (_sim.IsOver) EndRun();
                    break;
                case State.Paused:
                    if (_input.PausePressed) _state = State.Running;
                    break;
                case State.Over:
                    if (_input.StartPressed) NewRun(attract: false);
                    break;
            }

            Render();
        }

        private void Simulate(float dt)
        {
            _accumulator += dt;
            int steps = 0;
            while (_accumulator >= Tuning.FixedDt && steps < MaxStepsPerFrame && !_sim.IsOver)
            {
                _prevPos = Position();
                _pilot?.Update();
                _sim.Step();
                _accumulator -= Tuning.FixedDt;
                steps++;
                HandleEvents();
            }
            // After a long hitch, drop the time we could not catch up on rather than spiral.
            if (steps == MaxStepsPerFrame) _accumulator = 0f;
            _pos = Position();
        }

        private void HandleEvents()
        {
            foreach (var e in _sim.Events)
            {
                switch (e.Type)
                {
                    case SimEventType.Flipped:
                        _hud.Flash(e.World == World.Mirror ? new Color(0.5f, 0.3f, 1f) : new Color(1f, 0.95f, 0.8f), 0.55f);
                        _camera.Kick(e.World == World.Mirror ? 9f : -5f);
                        break;
                    case SimEventType.AutoReturn:
                    case SimEventType.Fell:
                        _hud.Flash(new Color(1f, 1f, 1f), 0.7f);
                        break;
                    case SimEventType.Stumbled:
                        _hud.Flash(new Color(1f, 0.5f, 0.3f), 0.35f);
                        break;
                    case SimEventType.FlipDenied:
                        _hud.Flash(new Color(0.3f, 0.3f, 0.35f), 0.2f);
                        break;
                }
                // Sound and haptics hook in here in Phase 3.
            }
            _sim.Events.Clear();
        }

        private void EndRun()
        {
            _state = State.Over;
            if (_sim.Score > _best)
            {
                _best = _sim.Score;
                PlayerPrefs.SetInt(BestKey, (int)System.Math.Min(_best, int.MaxValue));
                PlayerPrefs.Save();
            }
            // Phase 5: send _sim.Summary() plus the command log to the server for checking.
        }

        private void Render()
        {
            float alpha = _state == State.Running || _state == State.Title ? Mathf.Clamp01(_accumulator / Tuning.FixedDt) : 1f;
            var p = Vector3.Lerp(_prevPos, _pos, alpha);
            float t = Time.time;
            _track.Sync(p.z, t);
            _player.Show(p, _sim, t);
            _chaser.Show(p, _sim, _frameDt, t);
            _camera.Follow(p, _frameDt, _sim.Speed);
            _look.Update(_sim.World, _frameDt);
        }

        private void OnGUI()
        {
            var action = _hud.Draw(_sim, _state, _best, Event.current.type == EventType.Repaint ? _frameDt : 0f);
            _input.SetBlockedAreas(_hud.ButtonAreas);
            switch (action)
            {
                case PrototypeHud.Action.Start:
                case PrototypeHud.Action.Restart:
                    NewRun(attract: false);
                    break;
                case PrototypeHud.Action.Pause:
                    _state = State.Paused;
                    break;
                case PrototypeHud.Action.Resume:
                    _state = State.Running;
                    break;
                case PrototypeHud.Action.Flip:
                    _sim.Send(Command.Flip);
                    break;
                case PrototypeHud.Action.Board:
                    _sim.Send(Command.Board);
                    break;
            }
        }
    }
}
