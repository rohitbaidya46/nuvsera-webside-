using Nuvsera.BattleRoyale.Input;
using Nuvsera.BattleRoyale.Player;
using NUnit.Framework;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Tests
{
    /// <summary>
    /// Movement rules, run against real Unity physics. Window ▸ General ▸ Test Runner ▸ PlayMode ▸ Run All.
    /// Each test drives PlayerMotor.Simulate directly at 60 ticks per second, exactly like the game does.
    /// </summary>
    public sealed class PlayerMotorTests
    {
        const float Dt = 1f / 60f;
        GameObject _ground, _player, _ceiling;
        PlayerMotor _motor;
        PlayerMovementSettings _settings;

        [SetUp]
        public void SetUp()
        {
            _ground = GameObject.CreatePrimitive(PrimitiveType.Cube);
            _ground.transform.position = new Vector3(0, -0.5f, 0);
            _ground.transform.localScale = new Vector3(100, 1, 100);

            _settings = ScriptableObject.CreateInstance<PlayerMovementSettings>();
            _player = new GameObject("TestPlayer");
            _player.transform.position = new Vector3(0, 0.02f, 0);
            _player.AddComponent<CharacterController>();
            _motor = _player.AddComponent<PlayerMotor>();
            _motor.Init(_settings);
            Physics.SyncTransforms();
            Run(Frame(), 30); // settle onto the ground
        }

        [TearDown]
        public void TearDown()
        {
            Object.DestroyImmediate(_player);
            Object.DestroyImmediate(_ground);
            if (_ceiling) Object.DestroyImmediate(_ceiling);
            Object.DestroyImmediate(_settings);
        }

        static PlayerInputFrame Frame(Vector2 move = default, InputButtons held = InputButtons.None, InputButtons pressed = InputButtons.None)
            => new PlayerInputFrame { Move = move, Yaw = 0f, Held = held | pressed, Pressed = pressed };

        void Run(PlayerInputFrame f, int ticks)
        {
            for (int i = 0; i < ticks; i++)
            {
                _motor.Simulate(f, Dt);
                f.Pressed = InputButtons.None; // an edge lasts one tick
            }
        }

        [Test]
        public void SettlesOnTheGround()
        {
            Assert.IsTrue(_motor.Grounded);
            Assert.AreEqual(0f, _player.transform.position.y, 0.05f);
        }

        [Test]
        public void FullStickForward_ReachesRunSpeed()
        {
            Run(Frame(Vector2.up), 60);
            Assert.AreEqual(_settings.runSpeed, _motor.PlanarSpeed, 0.15f);
            Assert.Greater(_player.transform.position.z, 3f);
        }

        [Test]
        public void Sprint_IsFaster_AndOnlyWhenMovingForward()
        {
            Run(Frame(Vector2.up, InputButtons.Sprint), 60);
            Assert.IsTrue(_motor.Sprinting);
            Assert.AreEqual(_settings.sprintSpeed, _motor.PlanarSpeed, 0.15f);

            Run(Frame(Vector2.right, InputButtons.Sprint), 60);
            Assert.IsFalse(_motor.Sprinting, "no sprinting sideways");
        }

        [Test]
        public void Jump_ReachesJumpHeight_AndLands()
        {
            float maxY = 0f;
            bool landed = false;
            _motor.Landed += _ => landed = true;
            _motor.Simulate(Frame(pressed: InputButtons.Jump), Dt);
            for (int i = 0; i < 120; i++)
            {
                _motor.Simulate(Frame(), Dt);
                maxY = Mathf.Max(maxY, _player.transform.position.y);
            }
            Assert.AreEqual(_settings.jumpHeight, maxY, 0.12f);
            Assert.IsTrue(landed);
            Assert.IsTrue(_motor.Grounded);
        }

        [Test]
        public void Crouch_TogglesAndShrinksTheCapsule()
        {
            Run(Frame(pressed: InputButtons.Crouch), 30);
            Assert.AreEqual(Stance.Crouch, _motor.Stance);
            Assert.AreEqual(_settings.crouchHeight, _motor.CurrentHeight, 0.01f);

            Run(Frame(pressed: InputButtons.Crouch), 30);
            Assert.AreEqual(Stance.Stand, _motor.Stance);
            Assert.AreEqual(_settings.standHeight, _motor.CurrentHeight, 0.01f);
        }

        [Test]
        public void CannotStandUp_UnderALowCeiling()
        {
            Run(Frame(pressed: InputButtons.Crouch), 30);
            _ceiling = GameObject.CreatePrimitive(PrimitiveType.Cube);
            _ceiling.transform.position = new Vector3(0, 1.4f + 0.25f, 0); // underside at 1.4 m
            _ceiling.transform.localScale = new Vector3(4, 0.5f, 4);
            Physics.SyncTransforms();

            Run(Frame(pressed: InputButtons.Crouch), 30);
            Assert.AreEqual(Stance.Crouch, _motor.Stance, "stays crouched: no room to stand");
            Assert.Less(_motor.CurrentHeight, 1.4f);
        }

        [Test]
        public void JumpWhileCrouched_StandsUpInsteadOfJumping()
        {
            Run(Frame(pressed: InputButtons.Crouch), 30);
            Run(Frame(pressed: InputButtons.Jump), 30);
            Assert.AreEqual(Stance.Stand, _motor.Stance);
            Assert.AreEqual(0f, _player.transform.position.y, 0.05f, "did not jump");
        }

        [Test]
        public void JumpWhileProne_GoesToCrouch()
        {
            Run(Frame(pressed: InputButtons.Prone), 30);
            Assert.AreEqual(Stance.Prone, _motor.Stance);
            Run(Frame(pressed: InputButtons.Jump), 30);
            Assert.AreEqual(Stance.Crouch, _motor.Stance);
        }

        [Test]
        public void Crouching_StopsSprint_UntilSprintIsPressedAgain()
        {
            bool interrupted = false;
            _motor.SprintInterrupted += () => interrupted = true;
            Run(Frame(Vector2.up, InputButtons.Sprint), 30);
            Assert.IsTrue(_motor.Sprinting);

            Run(Frame(Vector2.up, InputButtons.Sprint, InputButtons.Crouch), 30);
            Assert.IsTrue(interrupted);
            Assert.AreEqual(Stance.Crouch, _motor.Stance, "holding sprint does not pull the player back up");
            Assert.IsFalse(_motor.Sprinting);

            Run(Frame(Vector2.up, InputButtons.Sprint, InputButtons.Sprint), 30);
            Assert.AreEqual(Stance.Stand, _motor.Stance, "pressing sprint again stands up");
            Assert.IsTrue(_motor.Sprinting);
        }

        [Test]
        public void SaveAndRestoreState_ReplaysTheSameWay()
        {
            var start = _motor.CaptureState();
            Run(Frame(new Vector2(0.4f, 1f), InputButtons.Sprint), 45);
            Vector3 first = _player.transform.position;

            _motor.RestoreState(start);
            Physics.SyncTransforms();
            Run(Frame(new Vector2(0.4f, 1f), InputButtons.Sprint), 45);
            Assert.Less(Vector3.Distance(first, _player.transform.position), 0.01f, "netcode replays must match");
        }
    }
}
