#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Engine/NetSerialization.h"
#include "RCMWeapon.generated.h"

class ARCMCharacter;
class UStaticMesh;
class UStaticMeshComponent;
class UPointLightComponent;
class USoundBase;

/** Result of one simulated bullet path. */
struct FRCMShotResult
{
	bool bHit = false;
	FHitResult Hit;
	FVector End = FVector::ZeroVector;
	float Distance = 0.f;
};

/**
 * Corvex AR-7: a full-auto assault rifle (original design and name).
 *
 * Who does what:
 *  - Owning client: fire timing, spread, recoil, viewmodel and effects (instant feedback).
 *    It sends each shot (eye position and direction) to the server.
 *  - Server: checks fire rate, ammo, reload, shot origin and aim, then simulates the bullet
 *    (velocity and drop) and applies damage. Only the server confirms hits.
 *  - Other clients: get tracer and muzzle effects by multicast.
 *
 * Phase 2 adds lag compensation (rewinding hitboxes to the shooter's time) in ServerProcessShot.
 * Until then, high-ping players have to lead moving targets a little.
 *
 * The model is built from engine cubes so it runs with no art. Replace the parts with a real
 * gun mesh later; keep the sight height for ADS (see AdsOffset).
 */
UCLASS(Blueprintable)
class RCM_API ARCMWeapon : public AActor
{
	GENERATED_BODY()

public:
	ARCMWeapon();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/** Every machine: attach to the character (first-person parts to the camera). */
	void Equip(ARCMCharacter* NewOwner);
	void OnOwnerDied();

	// ---------- Local input (owning client or listen-server host) ----------
	void StartFire();
	void StopFire();
	void Reload();
	/** The player's own look input, so recoil recovery doesn't undo the player's correction. */
	void NotifyPlayerLook(float DeltaPitch, float DeltaYaw);

	// ---------- HUD ----------
	int32 GetMagAmmo() const;
	int32 GetReserveAmmo() const;
	bool IsReloading() const;
	/** Current spread cone half-angle in degrees (hip spread, or ADS spread when aimed). */
	float GetSpreadDegrees() const;

	// ---------- Stats ----------
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") FText DisplayName;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") float RoundsPerMinute = 750.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") int32 MagazineSize = 30;
	/** Tactical reload keeps one round in the chamber (30 + 1). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") bool bChamberedRound = true;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") int32 StartingReserveAmmo = 210;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") float TacticalReloadTime = 2.1f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") float EmptyReloadTime = 2.7f;
	/** Delay after sprinting before the gun can fire. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Weapon") float SprintToFireTime = 0.18f;

	// Damage
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Damage") float DamageNear = 30.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Damage") float DamageFar = 22.f;
	/** Damage starts falling off here (cm) and reaches DamageFar at FalloffEnd. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Damage") float FalloffStart = 2500.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Damage") float FalloffEnd = 5000.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Damage") float HeadMultiplier = 1.4f;

	// Ballistics
	/** cm/s (800 m/s). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Ballistics") float MuzzleVelocity = 80000.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Ballistics") float BulletGravityScale = 1.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Ballistics") float MaxRange = 15000.f;

	// Spread (degrees, cone half-angle)
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float HipSpreadBase = 2.2f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float HipSpreadMoving = 1.8f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float HipSpreadAir = 4.f;
	/** ADS: the first shot goes exactly where the sights point. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float AdsSpreadBase = 0.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float AdsSpreadMoving = 0.35f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float BloomPerShot = 0.3f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float BloomMax = 2.f;
	/** Share of the bloom that applies when aimed. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float AdsBloomScale = 0.15f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Spread") float BloomRecoveryPerSecond = 6.f;

	// Recoil
	/** Per-shot camera kick in degrees: X = yaw (right +), Y = pitch (up +). Same every time, so it can be learned. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") TArray<FVector2D> RecoilPattern;
	/** After the pattern ends, the last LoopLength steps repeat. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") int32 RecoilLoopLength = 8;
	/** Random variation per shot (0.07 = +-7%). Keep it small so the pattern stays learnable. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoilNoise = 0.07f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoilCrouchScale = 0.85f;
	/** How fast each kick is applied to the camera (per second). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoilApplySpeed = 30.f;
	/** After a burst, the camera drifts back by this share of the recoil not already corrected by the player. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoveryFraction = 0.7f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoveryDelay = 0.08f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Recoil") float RecoverySpeed = 9.f;

	// Aim down sights
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") float AdsFOV = 72.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") float AdsTime = 0.22f;
	/** Viewmodel position relative to the camera at the hip and when aimed (sights on the screen centre). */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") FVector HipOffset = FVector(30.f, 13.f, -15.f);
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") FVector AdsOffset = FVector(24.f, 0.f, -5.6f);
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") FVector SprintOffset = FVector(-4.f, -5.f, -4.f);
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|ADS") FRotator SprintRotation = FRotator(-12.f, -28.f, 8.f);

	// Optional sounds (none are shipped: add your own original MetaSounds)
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Audio") TObjectPtr<USoundBase> FireSound;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Audio") TObjectPtr<USoundBase> DryFireSound;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Audio") TObjectPtr<USoundBase> ReloadSound;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Audio") TObjectPtr<USoundBase> HitMarkerSound;

	// Server checks (anti-cheat)
	/** Allowed distance between the client's shot origin and the server's eye position (cm). */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Server") float MaxOriginError = 150.f;
	/** Allowed angle between the client's shot and the server's view direction. Loose because of latency. */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Server") float MaxAimErrorDeg = 60.f;
	/** Fire-rate allowance for network jitter (1.15 = 15% over the real rate). */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Server") float FireRateTolerance = 1.15f;
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Server") float MaxShotBurst = 2.f;
	/** A shot that arrives this close to the end of a reload completes the reload. */
	UPROPERTY(EditDefaultsOnly, Category = "RCM|Server") float ReloadGrace = 0.15f;

protected:
	// ---------- Components ----------
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USceneComponent> Root;
	/** First-person model (only the owner sees it). Attached to the camera. */
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USceneComponent> FPRoot;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USceneComponent> FPMuzzle;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UPointLightComponent> FPFlash;
	/** Third-person model (everyone else). Attached to the hand or the stand-in body. */
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USceneComponent> TPRoot;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USceneComponent> TPMuzzle;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UPointLightComponent> TPFlash;

	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> FPParts;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> TPParts;
	TArray<FLinearColor> FPPartColors;
	TArray<FLinearColor> TPPartColors;

	TWeakObjectPtr<ARCMCharacter> OwnerChar;

	// ---------- Server state ----------
	UPROPERTY(ReplicatedUsing = OnRep_Ammo) int32 MagAmmo = 0;
	UPROPERTY(ReplicatedUsing = OnRep_Ammo) int32 ReserveAmmo = 0;
	/** Replicated to everyone (for reload animations later). */
	UPROPERTY(Replicated) bool bReloading = false;
	float ReloadEndTime = 0.f;
	FTimerHandle ReloadTimer;
	float ShotTokens = 2.f;
	float LastTokenTime = 0.f;
	int32 RejectedShots = 0;

	UFUNCTION() void OnRep_Ammo();

	UFUNCTION(Server, Reliable) void ServerFire(const FVector_NetQuantize10& Start, const FVector_NetQuantizeNormal& Direction);
	UFUNCTION(Server, Reliable) void ServerReload();
	UFUNCTION(Client, Unreliable) void ClientConfirmHit(bool bHead, bool bKill, float Damage);
	UFUNCTION(NetMulticast, Unreliable) void MulticastShotFX(const FVector_NetQuantize& Start, const FVector_NetQuantize& End);

	void ServerProcessShot(const FVector& Start, const FVector& Direction);
	void TraceBullet(const FVector& Start, const FVector& Direction, FRCMShotResult& Out) const;
	float DamageAtDistance(float Distance) const;
	void StartReloadServer();
	void FinishReloadServer();
	int32 MaxMagFor(int32 CurrentMag) const;

	// ---------- Owner-local state ----------
	bool bWantsToFire = false;
	float NextShotTime = 0.f;
	float LastLocalShotTime = -10.f;
	int32 ShotsInBurst = 0;
	float Bloom = 0.f;
	int32 LocalMag = 0;
	int32 LocalReserve = 0;
	bool bLocalReloading = false;
	float LocalReloadEnd = 0.f;

	FVector2D PendingRecoil = FVector2D::ZeroVector;
	FVector2D BurstRecoil = FVector2D::ZeroVector;
	FVector2D RecoveryLeft = FVector2D::ZeroVector;

	// Viewmodel animation
	float KickBack = 0.f;
	float KickPitch = 0.f;
	FRotator Sway = FRotator::ZeroRotator;
	float BobTime = 0.f;
	float FPFlashLeft = 0.f;
	float TPFlashLeft = 0.f;

	bool IsLocalOwner() const;
	bool CanFireLocal() const;
	void FireOneShot();
	void ApplyRecoilKick();
	void AddViewDelta(const FVector2D& Delta);
	void PlayLocalShotFX(const FVector& EyeStart, const FVector& Direction);
	void DrawTracer(const FVector& From, const FVector& To, bool bHit) const;
	void UpdateViewmodel(float DeltaSeconds);
	void UpdateRecoil(float DeltaSeconds);

	UStaticMeshComponent* AddPart(USceneComponent* Parent, const TCHAR* Name, UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, bool bFirstPerson, const FLinearColor& Color);
};
