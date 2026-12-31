#pragma once

#include "CoreMinimal.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "RCMCharacterMovementComponent.generated.h"

/**
 * RCM movement: walk, sprint, crouch, slide, jump, mantle and the ADS speed penalty.
 *
 * Networking: all of it is predicted on the owning client and re-simulated by the server
 * from the same inputs (Unreal's saved-move system). A client can't move faster than the
 * server allows; if it tries, the server corrects it. The inputs travel as move flags:
 *   FLAG_Custom_0 = wants to sprint
 *   FLAG_Custom_1 = wants to aim down sights
 * Crouch and jump use the engine's own flags.
 *
 * Slide = walking with a crouched capsule, a speed boost, low friction and a timer. That keeps
 * the engine's tested floor, slope, step and ledge handling.
 * Mantle = a MoveToForce root motion source, the engine's tool for predicted dashes, used
 * while the character is in MOVE_Flying (no gravity).
 */
UCLASS()
class RCM_API URCMCharacterMovementComponent : public UCharacterMovementComponent
{
	GENERATED_BODY()

public:
	URCMCharacterMovementComponent();

	// ---------- Speeds (cm/s) ----------
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Speed") float RCMWalkSpeed = 450.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Speed") float RCMSprintSpeed = 660.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Speed") float RCMCrouchSpeed = 220.f;
	/** Speed multiplier while aiming down sights. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Speed") float AimSpeedMultiplier = 0.55f;
	/** Sprint only applies when moving within this angle of where you face. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Speed") float SprintMaxAngleDeg = 50.f;

	// ---------- Slide ----------
	/** Minimum ground speed to turn a crouch press into a slide (needs sprint). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideMinEnterSpeed = 520.f;
	/** Speed added at the start of a slide. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideBoost = 260.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideMaxSpeed = 950.f;
	/** Longest slide in seconds. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideDuration = 0.85f;
	/** The slide ends below this speed. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideExitSpeed = 280.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideFriction = 0.25f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideBraking = 300.f;
	/** Extra acceleration down slopes while sliding (cm/s^2, scaled by the slope). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideGravity = 2400.f;
	/** Time after a slide before the next one can start. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Slide") float SlideCooldown = 0.35f;

	// ---------- Mantle ----------
	/** Ledges lower than this are steps; higher ones can be mantled (cm above the feet). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleMinHeight = 46.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleMaxHeight = 200.f;
	/** How far in front of the capsule a wall can be. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleReach = 60.f;
	/** How far past the edge the character ends up. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleInset = 40.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleBaseTime = 0.18f;
	/** Mantle time grows with height at this rate (cm/s). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Mantle") float MantleRiseSpeed = 420.f;

	// ---------- Input from the character (owning client) ----------
	void SetSprintInput(bool bWants) { Safe_bWantsToSprint = bWants; }
	void SetAimInput(bool bWants) { Safe_bWantsToAim = bWants; }

	// ---------- State ----------
	bool WantsToSprint() const { return Safe_bWantsToSprint; }
	bool WantsToAim() const { return Safe_bWantsToAim; }
	/** Sprint input held, moving forward on the ground, not aiming, crouched or sliding. */
	bool IsSprinting() const;
	bool IsSliding() const { return Safe_bIsSliding; }
	bool IsMantling() const;
	/** True when a jump press right now would mantle instead (used to block the normal jump). */
	bool CanMantleNow() const;

	// ---------- UCharacterMovementComponent ----------
	virtual float GetMaxSpeed() const override;
	virtual float GetMaxBrakingDeceleration() const override;
	virtual void CalcVelocity(float DeltaTime, float Friction, bool bFluid, float BrakingDeceleration) override;
	virtual bool CanCrouchInCurrentState() const override;
	virtual void UpdateCharacterStateBeforeMovement(float DeltaSeconds) override;
	virtual void UpdateCharacterStateAfterMovement(float DeltaSeconds) override;
	virtual FNetworkPredictionData_Client* GetPredictionData_Client() const override;

	// ---------- Predicted state ----------
	// Public only so the saved move can store and restore it. Gameplay code: use the
	// functions above, never write these directly.
	bool Safe_bWantsToSprint = false;
	bool Safe_bWantsToAim = false;
	bool Safe_bIsSliding = false;
	float SlideTimeLeft = 0.f;
	float SlideCooldownLeft = 0.f;

	/** Name of the mantle root motion source. */
	static const FName MantleSourceName;

protected:
	virtual void UpdateFromCompressedFlags(uint8 Flags) override;

	bool CanStartSlide() const;
	void EnterSlide();
	void ExitSlide();

	/** Finds a ledge in front: a wall, a walkable top within reach and room for the capsule. */
	bool FindMantleTarget(FVector& OutTarget) const;
	void StartMantle(const FVector& Target);
	bool HasActiveMantleSource() const;
};
