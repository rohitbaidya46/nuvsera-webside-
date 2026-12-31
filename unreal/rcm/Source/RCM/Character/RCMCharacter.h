#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RCMCharacter.generated.h"

class UCameraComponent;
class UCapsuleComponent;
class USphereComponent;
class UStaticMeshComponent;
class USkeletalMeshComponent;
class URCMCharacterMovementComponent;
class URCMHealthComponent;
class URCMInputSet;
class ARCMWeapon;
struct FInputActionValue;

/**
 * The RCM player character: first-person camera with full-body awareness, predicted movement
 * (see URCMCharacterMovementComponent) and one weapon.
 *
 * Visibility:
 *  - GetMesh() is the third-person body that other players see (OwnerNoSee). It still casts
 *    your own shadow.
 *  - FirstPersonBody is the same mesh with the head hidden, only you see it, so you see your
 *    legs and body when you look down.
 *  - With no skeletal mesh assigned (plain C++ prototype), simple stand-in shapes are shown
 *    to other players instead.
 *
 * Hitboxes: the capsule ignores bullets. HeadHitbox and BodyHitbox block the Weapon channel and
 * follow crouching. Later, with MetaHuman bodies, the physics asset bodies take over.
 */
UCLASS(Config = Game)
class RCM_API ARCMCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ARCMCharacter(const FObjectInitializer& ObjectInitializer);

	// AActor / APawn / ACharacter
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void Destroyed() override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;
	virtual void OnStartCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust) override;
	virtual void OnEndCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust) override;
	virtual void OnJumped_Implementation() override;
	virtual bool CanJumpInternal_Implementation() const override;

	// ---------- State (correct on every machine) ----------
	bool IsSprinting() const;
	bool IsSliding() const;
	bool IsMantling() const;
	bool IsAiming() const;
	bool IsDead() const { return bIsDead; }
	/** 0 = hip, 1 = fully aimed down sights (local smoothing). */
	float GetAimAlpha() const { return AimAlpha; }
	float GetSprintAlpha() const { return SprintAlpha; }
	/** Seconds since sprint ended (0 while sprinting). Weapons use it for sprint-to-fire delay. */
	float GetTimeSinceSprintEnd() const;

	UCameraComponent* GetFirstPersonCamera() const { return FirstPersonCamera; }
	ARCMWeapon* GetWeapon() const { return Weapon; }
	URCMHealthComponent* GetHealth() const { return Health; }
	URCMCharacterMovementComponent* GetRCMMovement() const { return RCMMovement; }

	/** Where the third-person weapon attaches (hand bone, or the capsule for stand-ins). */
	USceneComponent* GetThirdPersonWeaponParent(FName& OutSocket, FTransform& OutRelative) const;

	/** Server: the movement component read the ADS flag of a client move. */
	void SetAimingFromServerMove(bool bAiming);

	/** Owning client: the server confirmed one of our hits. The HUD shows a hit marker. */
	void NotifyHitConfirmed(bool bHead, bool bKill, float Damage);
	float LastHitConfirmTime = -10.f;
	bool bLastHitHead = false;
	bool bLastHitKill = false;
	float LastHitDamage = 0.f;

	// ---------- Player settings (local, saved to the user's Game.ini) ----------
	/** Degrees of turn per mouse count. 0.045 is about 29 cm per 360 degrees at 800 DPI. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float MouseSensitivity = 0.045f;
	/** Sensitivity multiplier while fully aimed down sights. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float AdsSensitivityMultiplier = 0.8f;
	/** Gamepad turn rates at full stick, degrees per second. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float StickYawRate = 230.f;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float StickPitchRate = 170.f;
	/** Stick response curve: 1 = linear, 2 = finer aim near the centre. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float StickExponent = 2.f;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") bool bInvertY = false;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") bool bToggleSprint = false;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") bool bToggleCrouch = true;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") bool bToggleAim = false;
	/** Horizontal field of view at the hip. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") float DefaultFOV = 90.f;
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "RCM|Settings") bool bShowDamageNumbers = true;

protected:
	// ---------- Components ----------
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<UCameraComponent> FirstPersonCamera;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<USkeletalMeshComponent> FirstPersonBody;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<USphereComponent> HeadHitbox;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<UCapsuleComponent> BodyHitbox;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<UStaticMeshComponent> StandInBody;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<UStaticMeshComponent> StandInHead;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "RCM") TObjectPtr<URCMHealthComponent> Health;

	UPROPERTY(Transient) TObjectPtr<URCMCharacterMovementComponent> RCMMovement;

	/** Optional input asset. Empty = the default layout built in code. */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Input") TObjectPtr<URCMInputSet> InputSet;

	UPROPERTY(EditDefaultsOnly, Category = "RCM|Weapon") TSubclassOf<ARCMWeapon> DefaultWeaponClass;

	/** Bone hidden on the first-person body (the camera sits inside the head). */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Body") FName FirstPersonHiddenBone = TEXT("head");
	/** Bone the third-person weapon attaches to when a skeletal mesh is set. */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Body") FName WeaponHandSocket = TEXT("hand_r");
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Body") FTransform WeaponHandOffset;

	/** Eye height when standing (relative to the capsule centre). */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Camera") float StandingEyeHeight = 64.f;
	/** Camera height smoothing when crouching or standing up. */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Camera") float CrouchCameraSpeed = 12.f;

	// ---------- Replicated ----------
	UPROPERTY(ReplicatedUsing = OnRep_Weapon) TObjectPtr<ARCMWeapon> Weapon;
	UPROPERTY(ReplicatedUsing = OnRep_IsDead) bool bIsDead = false;
	/** Aiming state for other players' clients (the owner and server use the movement flag). */
	UPROPERTY(Replicated) bool bAimingRep = false;

	UFUNCTION() void OnRep_Weapon();
	UFUNCTION() void OnRep_IsDead();

	/** Server: health reached 0. */
	UFUNCTION() void HandleDeath(AController* Killer, AActor* DamageCauser);

	// ---------- Input ----------
	void EnsureInputSet();
	void Input_Move(const FInputActionValue& Value);
	void Input_Look(const FInputActionValue& Value);
	void Input_LookStick(const FInputActionValue& Value);
	void Input_JumpStarted();
	void Input_JumpCompleted();
	void Input_CrouchStarted();
	void Input_CrouchCompleted();
	void Input_SprintStarted();
	void Input_SprintCompleted();
	void Input_FireStarted();
	void Input_FireCompleted();
	void Input_AimStarted();
	void Input_AimCompleted();
	void Input_Reload();

	void ApplyLook(float DeltaYaw, float DeltaPitch);
	void UpdateSprintIntent();
	void UpdateHitboxes(bool bCrouched);
	void SetupBodyMeshes();

	// Local input state
	bool bSprintHeld = false;
	bool bAimHeld = false;
	bool bFireHeld = false;

	// Local presentation state
	float AimAlpha = 0.f;
	float SprintAlpha = 0.f;
	float CrouchEyeOffset = 0.f;
	bool bWasSprinting = false;
	float LastSprintEndTime = -10.f;
};
