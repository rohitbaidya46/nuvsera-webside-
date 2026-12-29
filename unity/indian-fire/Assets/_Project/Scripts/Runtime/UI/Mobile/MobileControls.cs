using Nuvsera.BattleRoyale.Input;
using Nuvsera.BattleRoyale.Player;
using UnityEngine;

namespace Nuvsera.BattleRoyale.UI.Mobile
{
    /// <summary>
    /// The on-screen controls as one input source: joystick + look area + buttons.
    /// Add it to the player's PlayerInputCollector sources. It also keeps the sprint toggle and the
    /// joystick's sprint lock in step with the motor (both switch off when a crouch stops the sprint).
    /// </summary>
    public sealed class MobileControls : MonoBehaviour, IPlayerInputSource
    {
        [SerializeField] MobileJoystick joystick;
        [SerializeField] TouchLookArea lookArea;
        [SerializeField] MobileButton[] buttons = new MobileButton[0];
        [Tooltip("Optional: lets the controls react to the motor (sprint interrupted).")]
        [SerializeField] PlayerMotor motor;
        [Tooltip("Hide the touch controls on computers and in the editor unless this is on.")]
        [SerializeField] bool showOnDesktop = true;

        public MobileJoystick Joystick => joystick;
        public TouchLookArea LookArea => lookArea;

        void Awake()
        {
            if (!showOnDesktop && !Application.isMobilePlatform) gameObject.SetActive(false);
        }

        void OnEnable()
        {
            if (motor) motor.SprintInterrupted += OnSprintInterrupted;
        }

        void OnDisable()
        {
            if (motor) motor.SprintInterrupted -= OnSprintInterrupted;
        }

        public void Bind(PlayerMotor m)
        {
            if (motor) motor.SprintInterrupted -= OnSprintInterrupted;
            motor = m;
            if (motor && isActiveAndEnabled) motor.SprintInterrupted += OnSprintInterrupted;
        }

        void OnSprintInterrupted()
        {
            foreach (var b in buttons)
                if (b && b.Button == InputButtons.Sprint && b.ButtonMode == MobileButton.Mode.Toggle) b.SetOn(false);
            if (joystick) joystick.CancelSprintLock();
        }

        public void Poll(out Vector2 move, out Vector2 lookDegrees, out InputButtons held, out InputButtons pressed)
        {
            move = joystick ? joystick.Value : Vector2.zero;
            lookDegrees = lookArea ? lookArea.ConsumeDegrees() : Vector2.zero;
            held = InputButtons.None;
            pressed = InputButtons.None;

            if (joystick)
            {
                if (joystick.SprintActive) held |= InputButtons.Sprint;
                if (joystick.ConsumeSprintStart()) pressed |= InputButtons.Sprint;
            }
            for (int i = 0; i < buttons.Length; i++)
            {
                var b = buttons[i];
                if (!b) continue;
                b.Poll(out bool h, out bool p);
                if (h) held |= b.Button;
                if (p) pressed |= b.Button;
            }
        }
    }
}
