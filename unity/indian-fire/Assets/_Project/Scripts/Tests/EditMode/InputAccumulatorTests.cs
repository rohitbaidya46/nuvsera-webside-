using Nuvsera.BattleRoyale.Input;
using NUnit.Framework;
using UnityEngine;

namespace Nuvsera.BattleRoyale.Tests
{
    /// <summary>The rules that turn rendered-frame input into tick input. Window ▸ General ▸ Test Runner ▸ EditMode.</summary>
    public sealed class InputAccumulatorTests
    {
        [Test]
        public void QuickTapBetweenTicks_IsDeliveredAsPressedAndHeld()
        {
            var acc = new InputAccumulator();
            acc.AddFrame(Vector2.zero, Vector2.zero, InputButtons.Jump, InputButtons.Jump); // down
            acc.AddFrame(Vector2.zero, Vector2.zero, InputButtons.None, InputButtons.None); // up, same tick
            var f = acc.ConsumeTick();
            Assert.IsTrue(f.WasPressed(InputButtons.Jump));
            Assert.IsTrue(f.IsHeld(InputButtons.Jump));
        }

        [Test]
        public void PressedEdge_OnlyGoesToTheFirstTick()
        {
            var acc = new InputAccumulator();
            acc.AddFrame(Vector2.zero, Vector2.zero, InputButtons.Crouch, InputButtons.Crouch);
            Assert.IsTrue(acc.ConsumeTick().WasPressed(InputButtons.Crouch));
            var second = acc.ConsumeTick(); // same rendered frame, second tick
            Assert.IsFalse(second.WasPressed(InputButtons.Crouch));
            Assert.IsTrue(second.IsHeld(InputButtons.Crouch), "still held down");
        }

        [Test]
        public void ReleasedButton_IsNotHeldInTheNextTick()
        {
            var acc = new InputAccumulator();
            acc.AddFrame(Vector2.zero, Vector2.zero, InputButtons.Sprint, InputButtons.Sprint);
            acc.ConsumeTick();
            acc.AddFrame(Vector2.zero, Vector2.zero, InputButtons.None, InputButtons.None);
            acc.ConsumeTick();
            Assert.IsFalse(acc.ConsumeTick().IsHeld(InputButtons.Sprint));
        }

        [Test]
        public void Look_AddsUp_WrapsYaw_AndClampsPitch()
        {
            var acc = new InputAccumulator { MinPitch = -70f, MaxPitch = 60f };
            acc.AddFrame(Vector2.zero, new Vector2(350f, 50f), InputButtons.None, InputButtons.None);
            acc.AddFrame(Vector2.zero, new Vector2(20f, 50f), InputButtons.None, InputButtons.None);
            Assert.AreEqual(10f, acc.Yaw, 0.001f);
            Assert.AreEqual(60f, acc.Pitch, 0.001f);
        }

        [Test]
        public void Move_IsClampedToLengthOne()
        {
            var acc = new InputAccumulator();
            acc.AddFrame(new Vector2(1f, 1f), Vector2.zero, InputButtons.None, InputButtons.None);
            Assert.AreEqual(1f, acc.ConsumeTick().Move.magnitude, 0.001f);
        }
    }
}
