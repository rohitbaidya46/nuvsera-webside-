#include "Weapons/RCMWeapon.h"
#include "RCM.h"
#include "Core/RCMHelpers.h"
#include "Character/RCMCharacter.h"
#include "Combat/RCMHealthComponent.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Net/UnrealNetwork.h"
#include "UObject/ConstructorHelpers.h"
#include "DrawDebugHelpers.h"
#include "TimerManager.h"
#include "HAL/IConsoleManager.h"

static TAutoConsoleVariable<int32> CVarRCMTracers(
	TEXT("rcm.Tracers"), 1,
	TEXT("Draw bullet tracers and impacts as debug lines (development builds only). 0 = off."));

ARCMWeapon::ARCMWeapon()
{
	PrimaryActorTick.bCanEverTick = true;
	bReplicates = true;
	SetReplicateMovement(false); // attached to its character on every machine

	DisplayName = NSLOCTEXT("RCM", "CorvexAR7", "Corvex AR-7");

	// Learnable pattern: strong climb, drift right, swing left, then a small zig-zag.
	RecoilPattern = {
		{ 0.00f, 0.55f }, { 0.05f, 0.55f }, { 0.08f, 0.50f }, { 0.10f, 0.48f }, { 0.12f, 0.45f },
		{ 0.18f, 0.40f }, { 0.22f, 0.38f }, { 0.18f, 0.36f }, { 0.10f, 0.34f }, { 0.00f, 0.32f },
		{ -0.12f, 0.30f }, { -0.20f, 0.30f }, { -0.24f, 0.28f }, { -0.20f, 0.28f }, { -0.12f, 0.26f },
		{ -0.05f, 0.26f },
		{ 0.10f, 0.25f }, { 0.16f, 0.25f }, { 0.10f, 0.24f }, { 0.00f, 0.24f },
		{ -0.10f, 0.24f }, { -0.16f, 0.24f }, { -0.10f, 0.24f }, { 0.00f, 0.24f },
	};

	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	SetRootComponent(Root);

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeMesh(TEXT("/Engine/BasicShapes/Cube.Cube"));
	UStaticMesh* Cube = CubeMesh.Object;

	const FLinearColor Body(0.04f, 0.045f, 0.05f);
	const FLinearColor Metal(0.015f, 0.015f, 0.018f);
	const FLinearColor Polymer(0.10f, 0.09f, 0.07f);
	const FLinearColor Sight(1.0f, 0.42f, 0.05f);

	// ---- First-person model (cm, relative to FPRoot; +X forward, +Z up) ----
	FPRoot = CreateDefaultSubobject<USceneComponent>(TEXT("FPRoot"));
	FPRoot->SetupAttachment(Root);
	AddPart(FPRoot, TEXT("FP_Receiver"), Cube, FVector(0.f, 0.f, 0.f), FVector(42.f, 4.5f, 7.f), true, Body);
	AddPart(FPRoot, TEXT("FP_Barrel"), Cube, FVector(31.f, 0.f, 1.5f), FVector(22.f, 2.f, 2.f), true, Metal);
	AddPart(FPRoot, TEXT("FP_Handguard"), Cube, FVector(16.f, 0.f, 0.5f), FVector(16.f, 5.f, 5.5f), true, Polymer);
	AddPart(FPRoot, TEXT("FP_Mag"), Cube, FVector(4.f, 0.f, -9.f), FVector(6.f, 3.5f, 14.f), true, Metal);
	AddPart(FPRoot, TEXT("FP_Grip"), Cube, FVector(-9.f, 0.f, -7.f), FVector(4.f, 3.5f, 9.f), true, Polymer);
	AddPart(FPRoot, TEXT("FP_Stock"), Cube, FVector(-27.f, 0.f, -1.f), FVector(16.f, 4.f, 6.f), true, Polymer);
	// Sights: the tops sit at Z = 5.5 (rear) and 6.0 (front). AdsOffset.Z = -5.6 puts them on the screen centre.
	AddPart(FPRoot, TEXT("FP_RearSight"), Cube, FVector(-14.f, 0.f, 4.5f), FVector(1.2f, 1.2f, 2.f), true, Sight);
	AddPart(FPRoot, TEXT("FP_FrontSight"), Cube, FVector(18.f, 0.f, 4.75f), FVector(0.8f, 0.6f, 2.5f), true, Sight);

	FPMuzzle = CreateDefaultSubobject<USceneComponent>(TEXT("FPMuzzle"));
	FPMuzzle->SetupAttachment(FPRoot);
	FPMuzzle->SetRelativeLocation(FVector(43.f, 0.f, 1.5f));

	FPFlash = CreateDefaultSubobject<UPointLightComponent>(TEXT("FPFlash"));
	FPFlash->SetupAttachment(FPMuzzle);
	FPFlash->SetIntensity(0.f);
	FPFlash->SetAttenuationRadius(400.f);
	FPFlash->SetLightColor(FLinearColor(1.f, 0.7f, 0.35f));
	FPFlash->SetCastShadows(false);

	// ---- Third-person model ----
	TPRoot = CreateDefaultSubobject<USceneComponent>(TEXT("TPRoot"));
	TPRoot->SetupAttachment(Root);
	AddPart(TPRoot, TEXT("TP_Body"), Cube, FVector(0.f, 0.f, 0.f), FVector(60.f, 5.f, 8.f), false, Body);
	AddPart(TPRoot, TEXT("TP_Mag"), Cube, FVector(6.f, 0.f, -9.f), FVector(6.f, 3.5f, 14.f), false, Metal);
	AddPart(TPRoot, TEXT("TP_Stock"), Cube, FVector(-30.f, 0.f, -1.f), FVector(14.f, 4.f, 6.f), false, Polymer);

	TPMuzzle = CreateDefaultSubobject<USceneComponent>(TEXT("TPMuzzle"));
	TPMuzzle->SetupAttachment(TPRoot);
	TPMuzzle->SetRelativeLocation(FVector(32.f, 0.f, 1.f));

	TPFlash = CreateDefaultSubobject<UPointLightComponent>(TEXT("TPFlash"));
	TPFlash->SetupAttachment(TPMuzzle);
	TPFlash->SetIntensity(0.f);
	TPFlash->SetAttenuationRadius(400.f);
	TPFlash->SetLightColor(FLinearColor(1.f, 0.7f, 0.35f));
	TPFlash->SetCastShadows(false);
}

UStaticMeshComponent* ARCMWeapon::AddPart(USceneComponent* Parent, const TCHAR* Name, UStaticMesh* Mesh, const FVector& Location, const FVector& SizeCm, bool bFirstPerson, const FLinearColor& Color)
{
	UStaticMeshComponent* Part = CreateDefaultSubobject<UStaticMeshComponent>(FName(Name));
	Part->SetupAttachment(Parent);
	Part->SetStaticMesh(Mesh);
	Part->SetRelativeLocation(Location);
	Part->SetRelativeScale3D(SizeCm / 100.f); // the engine cube is 100 cm
	RCMHelpers::ConfigureCosmetic(Part);
	if (bFirstPerson)
	{
		Part->SetOnlyOwnerSee(true);
		Part->SetCastShadow(false);
		FPParts.Add(Part);
		FPPartColors.Add(Color);
	}
	else
	{
		Part->SetOwnerNoSee(true);
		Part->bCastHiddenShadow = true;
		TPParts.Add(Part);
		TPPartColors.Add(Color);
	}
	return Part;
}

void ARCMWeapon::BeginPlay()
{
	Super::BeginPlay();

	for (int32 i = 0; i < FPParts.Num(); ++i)
	{
		RCMHelpers::Tint(FPParts[i], FPPartColors.IsValidIndex(i) ? FPPartColors[i] : FLinearColor::Gray);
	}
	for (int32 i = 0; i < TPParts.Num(); ++i)
	{
		RCMHelpers::Tint(TPParts[i], TPPartColors.IsValidIndex(i) ? TPPartColors[i] : FLinearColor::Gray);
	}

	if (HasAuthority())
	{
		MagAmmo = MagazineSize;
		ReserveAmmo = StartingReserveAmmo;
	}
	LocalMag = MagAmmo;
	LocalReserve = ReserveAmmo;
}

void ARCMWeapon::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME_CONDITION(ARCMWeapon, MagAmmo, COND_OwnerOnly);
	DOREPLIFETIME_CONDITION(ARCMWeapon, ReserveAmmo, COND_OwnerOnly);
	DOREPLIFETIME(ARCMWeapon, bReloading);
}

void ARCMWeapon::Equip(ARCMCharacter* NewOwner)
{
	OwnerChar = NewOwner;
	if (!NewOwner)
	{
		return;
	}

	AttachToActor(NewOwner, FAttachmentTransformRules::SnapToTargetNotIncludingScale);
	FPRoot->AttachToComponent(NewOwner->GetFirstPersonCamera(), FAttachmentTransformRules::KeepRelativeTransform);
	FPRoot->SetRelativeLocationAndRotation(HipOffset, FRotator::ZeroRotator);

	FName Socket;
	FTransform Relative;
	USceneComponent* Parent = NewOwner->GetThirdPersonWeaponParent(Socket, Relative);
	TPRoot->AttachToComponent(Parent, FAttachmentTransformRules::KeepRelativeTransform, Socket);
	TPRoot->SetRelativeTransform(Relative);

	// Owner-only visibility is decided when the render proxy is made: refresh it now that the
	// owner is known on this machine.
	for (UStaticMeshComponent* Part : FPParts) { Part->MarkRenderStateDirty(); }
	for (UStaticMeshComponent* Part : TPParts) { Part->MarkRenderStateDirty(); }

	LocalMag = MagAmmo;
	LocalReserve = ReserveAmmo;
}

void ARCMWeapon::OnOwnerDied()
{
	bWantsToFire = false;
	bLocalReloading = false;
	FPRoot->SetVisibility(false, true);
	if (HasAuthority())
	{
		GetWorldTimerManager().ClearTimer(ReloadTimer);
		bReloading = false;
	}
}

bool ARCMWeapon::IsLocalOwner() const
{
	const ARCMCharacter* Char = OwnerChar.Get();
	return Char && Char->IsLocallyControlled();
}

// ----------------------------------------------------------------------------
// HUD queries
// ----------------------------------------------------------------------------

int32 ARCMWeapon::GetMagAmmo() const
{
	return HasAuthority() ? MagAmmo : LocalMag;
}

int32 ARCMWeapon::GetReserveAmmo() const
{
	return HasAuthority() ? ReserveAmmo : LocalReserve;
}

bool ARCMWeapon::IsReloading() const
{
	return HasAuthority() ? bReloading : bLocalReloading;
}

int32 ARCMWeapon::MaxMagFor(int32 CurrentMag) const
{
	return MagazineSize + ((bChamberedRound && CurrentMag > 0) ? 1 : 0);
}

float ARCMWeapon::GetSpreadDegrees() const
{
	const ARCMCharacter* Char = OwnerChar.Get();
	if (!Char)
	{
		return HipSpreadBase;
	}
	const float Speed01 = FMath::Clamp(static_cast<float>(Char->GetVelocity().Size2D()) / 450.f, 0.f, 1.5f);
	const bool bInAir = Char->GetCharacterMovement() && !Char->GetCharacterMovement()->IsMovingOnGround();

	float Hip = HipSpreadBase + HipSpreadMoving * Speed01 + Bloom;
	if (bInAir)
	{
		Hip += HipSpreadAir;
	}
	if (Char->bIsCrouched)
	{
		Hip *= 0.8f;
	}
	const float Ads = AdsSpreadBase + AdsSpreadMoving * FMath::Min(Speed01, 1.f) + Bloom * AdsBloomScale + (bInAir ? HipSpreadAir * 0.5f : 0.f);
	return FMath::Lerp(Hip, Ads, Char->GetAimAlpha());
}

// ----------------------------------------------------------------------------
// Local firing (owning client)
// ----------------------------------------------------------------------------

void ARCMWeapon::StartFire()
{
	if (!IsLocalOwner())
	{
		return;
	}
	bWantsToFire = true;
	const float Now = GetWorld()->GetTimeSeconds();
	NextShotTime = FMath::Max(NextShotTime, Now); // the first shot fires on this frame's Tick
}

void ARCMWeapon::StopFire()
{
	bWantsToFire = false;
}

bool ARCMWeapon::CanFireLocal() const
{
	const ARCMCharacter* Char = OwnerChar.Get();
	return Char
		&& !Char->IsDead()
		&& !IsReloading()
		&& !Char->IsSprinting()
		&& !Char->IsMantling()
		&& Char->GetTimeSinceSprintEnd() >= SprintToFireTime;
}

void ARCMWeapon::FireOneShot()
{
	ARCMCharacter* Char = OwnerChar.Get();
	AController* Controller = Char ? Char->GetController() : nullptr;
	if (!Char || !Controller)
	{
		return;
	}

	if (GetMagAmmo() <= 0)
	{
		bWantsToFire = false;
		if (DryFireSound)
		{
			UGameplayStatics::PlaySound2D(this, DryFireSound);
		}
		if (GetReserveAmmo() > 0)
		{
			Reload(); // auto-reload on an empty trigger pull
		}
		return;
	}

	const float Now = GetWorld()->GetTimeSeconds();
	const FVector EyeStart = Char->GetFirstPersonCamera()->GetComponentLocation();
	const FVector AimDir = Controller->GetControlRotation().Vector();
	const float Spread = GetSpreadDegrees();
	const FVector Direction = Spread > KINDA_SMALL_NUMBER ? FMath::VRandCone(AimDir, FMath::DegreesToRadians(Spread)) : AimDir;

	if (!HasAuthority())
	{
		--LocalMag; // predicted; the server's count replicates back
	}
	LastLocalShotTime = Now;
	++ShotsInBurst;
	Bloom = FMath::Min(Bloom + BloomPerShot, BloomMax);

	ApplyRecoilKick();
	PlayLocalShotFX(EyeStart, Direction);

	if (HasAuthority())
	{
		ServerProcessShot(EyeStart, Direction);
	}
	else
	{
		ServerFire(EyeStart, Direction);
	}
}

void ARCMWeapon::Reload()
{
	if (!IsLocalOwner())
	{
		return;
	}
	if (HasAuthority())
	{
		StartReloadServer();
		return;
	}
	if (bLocalReloading || LocalReserve <= 0 || LocalMag >= MaxMagFor(LocalMag))
	{
		return;
	}
	bLocalReloading = true;
	bWantsToFire = false;
	LocalReloadEnd = GetWorld()->GetTimeSeconds() + (LocalMag == 0 ? EmptyReloadTime : TacticalReloadTime);
	if (ReloadSound)
	{
		UGameplayStatics::PlaySound2D(this, ReloadSound);
	}
	ServerReload();
}

void ARCMWeapon::OnRep_Ammo()
{
	// Accept the server's count when we're not in the middle of predicting shots or a reload.
	const float Now = GetWorld()->GetTimeSeconds();
	if (!bLocalReloading && Now - LastLocalShotTime > 0.3f)
	{
		LocalMag = MagAmmo;
		LocalReserve = ReserveAmmo;
	}
}

// ----------------------------------------------------------------------------
// Recoil (owning client). It moves the real aim, not only the camera, like in modern shooters.
// ----------------------------------------------------------------------------

void ARCMWeapon::ApplyRecoilKick()
{
	if (RecoilPattern.Num() == 0)
	{
		return;
	}
	const int32 ShotIndex = ShotsInBurst - 1;
	const int32 Count = RecoilPattern.Num();
	const int32 Loop = FMath::Clamp(RecoilLoopLength, 1, Count);
	const int32 Index = ShotIndex < Count ? ShotIndex : (Count - Loop) + ((ShotIndex - Count) % Loop);

	FVector2D Kick = RecoilPattern[Index];
	Kick *= 1.f + FMath::FRandRange(-RecoilNoise, RecoilNoise);
	if (const ARCMCharacter* Char = OwnerChar.Get())
	{
		if (Char->bIsCrouched)
		{
			Kick *= RecoilCrouchScale;
		}
	}

	PendingRecoil += Kick;
	BurstRecoil += Kick;
	RecoveryLeft = FVector2D::ZeroVector; // no recovery while the burst continues

	// Viewmodel kick
	KickBack = FMath::Min(KickBack + 1.6f, 4.f);
	KickPitch = FMath::Min(KickPitch + 1.2f, 4.f);
}

void ARCMWeapon::NotifyPlayerLook(float DeltaPitch, float DeltaYaw)
{
	// Pulling down against the climb counts as corrected recoil: don't recover it again later.
	if (DeltaPitch < 0.f)
	{
		if (ShotsInBurst > 0)
		{
			BurstRecoil.Y = FMath::Max(0.0, BurstRecoil.Y + DeltaPitch);
		}
		else if (RecoveryLeft.Y > 0.0)
		{
			RecoveryLeft.Y = FMath::Max(0.0, RecoveryLeft.Y + DeltaPitch);
		}
	}

	// Viewmodel sway: the gun lags slightly behind the camera.
	const float SwayScale = OwnerChar.IsValid() ? FMath::Lerp(1.f, 0.25f, OwnerChar->GetAimAlpha()) : 1.f;
	Sway.Yaw = FMath::Clamp(Sway.Yaw - DeltaYaw * 0.6f * SwayScale, -4.f, 4.f);
	Sway.Pitch = FMath::Clamp(Sway.Pitch - DeltaPitch * 0.6f * SwayScale, -4.f, 4.f);
}

void ARCMWeapon::AddViewDelta(const FVector2D& Delta)
{
	ARCMCharacter* Char = OwnerChar.Get();
	AController* Controller = Char ? Char->GetController() : nullptr;
	if (!Controller)
	{
		return;
	}
	FRotator Rotation = Controller->GetControlRotation();
	Rotation.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Rotation.Pitch) + static_cast<float>(Delta.Y), -89.f, 89.f);
	Rotation.Yaw += static_cast<float>(Delta.X);
	Controller->SetControlRotation(Rotation);
}

void ARCMWeapon::UpdateRecoil(float DeltaSeconds)
{
	const float Now = GetWorld()->GetTimeSeconds();
	const float ShotInterval = 60.f / FMath::Max(1.f, RoundsPerMinute);

	// Apply pending kicks quickly but not in one frame (smoother, frame-rate independent).
	if (!PendingRecoil.IsNearlyZero(1e-4))
	{
		const FVector2D Step = PendingRecoil * FMath::Min(1.f, DeltaSeconds * RecoilApplySpeed);
		PendingRecoil -= Step;
		AddViewDelta(Step);
	}

	// The burst ended: the pattern restarts and part of the climb recovers.
	if (ShotsInBurst > 0 && Now - LastLocalShotTime > ShotInterval * 1.5f + RecoveryDelay)
	{
		RecoveryLeft = BurstRecoil * RecoveryFraction;
		BurstRecoil = FVector2D::ZeroVector;
		ShotsInBurst = 0;
	}
	if (!RecoveryLeft.IsNearlyZero(1e-4))
	{
		const FVector2D Step = RecoveryLeft * FMath::Min(1.f, DeltaSeconds * RecoverySpeed);
		RecoveryLeft -= Step;
		AddViewDelta(-Step);
	}

	if (Now - LastLocalShotTime > 0.1f)
	{
		Bloom = FMath::Max(0.f, Bloom - BloomRecoveryPerSecond * DeltaSeconds);
	}
}

// ----------------------------------------------------------------------------
// Tick
// ----------------------------------------------------------------------------

void ARCMWeapon::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	// Muzzle flash lights (any machine that turned one on)
	if (FPFlashLeft > 0.f && (FPFlashLeft -= DeltaSeconds) <= 0.f) { FPFlash->SetIntensity(0.f); }
	if (TPFlashLeft > 0.f && (TPFlashLeft -= DeltaSeconds) <= 0.f) { TPFlash->SetIntensity(0.f); }

	if (!IsLocalOwner())
	{
		return;
	}

	const float Now = GetWorld()->GetTimeSeconds();

	// Predicted reload finished: move rounds from the reserve to the magazine.
	if (bLocalReloading && Now >= LocalReloadEnd)
	{
		const int32 Take = FMath::Min(MaxMagFor(LocalMag) - LocalMag, LocalReserve);
		LocalMag += Take;
		LocalReserve -= Take;
		bLocalReloading = false;
	}

	// Fire loop. Catches up when the frame rate is lower than the fire rate.
	const float ShotInterval = 60.f / FMath::Max(1.f, RoundsPerMinute);
	int32 Safety = 0;
	while (bWantsToFire && Now >= NextShotTime && CanFireLocal() && Safety++ < 4)
	{
		FireOneShot();
		NextShotTime = FMath::Max(NextShotTime + ShotInterval, Now - ShotInterval);
	}
	if (!bWantsToFire && NextShotTime < Now)
	{
		NextShotTime = Now - 0.0001f; // ready to fire immediately on the next press
	}

	UpdateRecoil(DeltaSeconds);
	UpdateViewmodel(DeltaSeconds);
}

void ARCMWeapon::UpdateViewmodel(float DeltaSeconds)
{
	const ARCMCharacter* Char = OwnerChar.Get();
	if (!Char)
	{
		return;
	}
	const float Aim = Char->GetAimAlpha();
	const float SprintA = Char->GetSprintAlpha();
	const bool bOnGround = Char->GetCharacterMovement() && Char->GetCharacterMovement()->IsMovingOnGround();
	const float Speed01 = bOnGround ? FMath::Clamp(static_cast<float>(Char->GetVelocity().Size2D()) / 660.f, 0.f, 1.f) : 0.f;

	FVector Location = FMath::Lerp(HipOffset, AdsOffset, Aim) + SprintOffset * SprintA;
	FRotator Rotation = SprintRotation * SprintA;

	// Walk bob (much smaller when aimed)
	BobTime += DeltaSeconds * (7.f + 5.f * SprintA) * Speed01;
	const float BobScale = Speed01 * (1.f - 0.85f * Aim) * (1.f + SprintA);
	Location.Y += FMath::Sin(BobTime) * 0.5f * BobScale;
	Location.Z += FMath::Abs(FMath::Cos(BobTime)) * -0.6f * BobScale;

	// Look sway and shot kick, both easing back to zero
	Sway = FMath::RInterpTo(Sway, FRotator::ZeroRotator, DeltaSeconds, 8.f);
	KickBack = FMath::FInterpTo(KickBack, 0.f, DeltaSeconds, 18.f);
	KickPitch = FMath::FInterpTo(KickPitch, 0.f, DeltaSeconds, 16.f);
	Rotation += Sway;
	Location.X -= KickBack * FMath::Lerp(1.f, 0.5f, Aim);
	Rotation.Pitch += KickPitch * FMath::Lerp(1.f, 0.3f, Aim);

	FPRoot->SetRelativeLocationAndRotation(Location, Rotation);
}

// ----------------------------------------------------------------------------
// Effects
// ----------------------------------------------------------------------------

void ARCMWeapon::PlayLocalShotFX(const FVector& EyeStart, const FVector& Direction)
{
	FPFlash->SetIntensity(6000.f);
	FPFlashLeft = 0.04f;
	if (FireSound)
	{
		UGameplayStatics::PlaySound2D(this, FireSound);
	}

	// Cosmetic trace for the local tracer. The real hit is decided on the server.
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RCMCosmeticShot), false, this);
	Params.AddIgnoredActor(GetOwner());
	FHitResult Hit;
	const FVector End = EyeStart + Direction * MaxRange;
	const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, EyeStart, End, ECC_RCMWeapon, Params);
	DrawTracer(FPMuzzle->GetComponentLocation(), bHit ? FVector(Hit.ImpactPoint) : End, bHit);
}

void ARCMWeapon::DrawTracer(const FVector& From, const FVector& To, bool bHit) const
{
#if ENABLE_DRAW_DEBUG
	// Prototype tracers. Replace with a Niagara tracer and impact effects (debug drawing is
	// compiled out of Shipping builds).
	if (CVarRCMTracers.GetValueOnGameThread() != 0)
	{
		DrawDebugLine(GetWorld(), From, To, FColor(255, 200, 90), false, 0.05f, 0, 0.6f);
		if (bHit)
		{
			DrawDebugPoint(GetWorld(), To, 7.f, FColor(255, 60, 30), false, 1.5f);
		}
	}
#endif
}

void ARCMWeapon::MulticastShotFX_Implementation(const FVector_NetQuantize& Start, const FVector_NetQuantize& End)
{
	if (GetNetMode() == NM_DedicatedServer || IsLocalOwner())
	{
		return; // the shooter already played its own effects
	}
	TPFlash->SetIntensity(6000.f);
	TPFlashLeft = 0.05f;
	if (FireSound)
	{
		UGameplayStatics::PlaySoundAtLocation(this, FireSound, TPMuzzle->GetComponentLocation());
	}
	DrawTracer(TPMuzzle->GetComponentLocation(), End, true);
}

void ARCMWeapon::ClientConfirmHit_Implementation(bool bHead, bool bKill, float Damage)
{
	if (ARCMCharacter* Char = OwnerChar.Get())
	{
		Char->NotifyHitConfirmed(bHead, bKill, Damage);
	}
	if (HitMarkerSound)
	{
		UGameplayStatics::PlaySound2D(this, HitMarkerSound);
	}
}

// ----------------------------------------------------------------------------
// Server
// ----------------------------------------------------------------------------

void ARCMWeapon::ServerFire_Implementation(const FVector_NetQuantize10& Start, const FVector_NetQuantizeNormal& Direction)
{
	ServerProcessShot(Start, Direction);
}

void ARCMWeapon::ServerReload_Implementation()
{
	StartReloadServer();
}

void ARCMWeapon::ServerProcessShot(const FVector& Start, const FVector& InDirection)
{
	ARCMCharacter* Char = OwnerChar.Get();
	if (!Char || Char->IsDead())
	{
		return;
	}
	const float Now = GetWorld()->GetTimeSeconds();

	auto Reject = [this](const TCHAR* Reason)
	{
		++RejectedShots;
		// Repeated rejections are a cheat signal (or a very bad connection). Phase 7 sends these
		// to the anti-cheat backend instead of the log.
		if (RejectedShots % 20 == 1)
		{
			UE_LOG(LogRCM, Warning, TEXT("%s: shot rejected (%s), %d so far"), *GetNameSafe(GetOwner()), Reason, RejectedShots);
		}
	};

	// 1) Reloading? Shots right at the end of a reload are allowed (client finished a little earlier).
	if (bReloading)
	{
		if (ReloadEndTime - Now <= ReloadGrace)
		{
			FinishReloadServer();
		}
		else
		{
			Reject(TEXT("reloading"));
			return;
		}
	}
	// 2) Ammo
	if (MagAmmo <= 0)
	{
		Reject(TEXT("no ammo"));
		return;
	}
	// 3) Fire rate: a token bucket refilled at the real rate plus a jitter allowance.
	const float ShotsPerSecond = RoundsPerMinute / 60.f;
	ShotTokens = FMath::Min(MaxShotBurst, ShotTokens + (Now - LastTokenTime) * ShotsPerSecond * FireRateTolerance);
	LastTokenTime = Now;
	if (ShotTokens < 1.f)
	{
		Reject(TEXT("fire rate"));
		return;
	}
	ShotTokens -= 1.f;
	// 4) Origin near where the server thinks the eyes are.
	if (FVector::DistSquared(Start, Char->GetPawnViewLocation()) > FMath::Square(MaxOriginError))
	{
		Reject(TEXT("origin"));
		return;
	}
	// 5) Direction roughly where the server thinks the player looks. This catches crude
	//    "shoot behind you" hacks only; aimbots need anti-cheat software and stats analysis.
	const FVector Direction = InDirection.GetSafeNormal();
	if (Direction.IsNearlyZero())
	{
		Reject(TEXT("direction"));
		return;
	}
	// The control rotation arrives with every movement update, so it is the freshest view the server has.
	const AController* Controller = Char->GetController();
	const FVector ServerAim = Controller ? Controller->GetControlRotation().Vector() : Char->GetActorForwardVector();
	const float Dot = FMath::Clamp(static_cast<float>(FVector::DotProduct(Direction, ServerAim)), -1.f, 1.f);
	if (FMath::RadiansToDegrees(FMath::Acos(Dot)) > MaxAimErrorDeg)
	{
		Reject(TEXT("aim angle"));
		return;
	}

	--MagAmmo;

	// Phase 2: rewind other players' hitboxes to the shooter's time here (lag compensation).
	FRCMShotResult Result;
	TraceBullet(Start, Direction, Result);

	if (Result.bHit)
	{
		AActor* HitActor = Result.Hit.GetActor();
		UPrimitiveComponent* HitComp = Result.Hit.GetComponent();
		URCMHealthComponent* TargetHealth = HitActor ? HitActor->FindComponentByClass<URCMHealthComponent>() : nullptr;
		if (TargetHealth && HitActor != Char)
		{
			const bool bHead = HitComp && HitComp->ComponentHasTag(RCMHelpers::HeadTag());
			const float Damage = DamageAtDistance(Result.Distance) * (bHead ? HeadMultiplier : 1.f);
			bool bKilled = false;
			const float Dealt = TargetHealth->ApplyDamage(Damage, Char->GetController(), this, bHead, bKilled);
			if (Dealt > 0.f)
			{
				ClientConfirmHit(bHead, bKilled, Dealt);
			}
		}
	}

	MulticastShotFX(Start, Result.End);
}

void ARCMWeapon::TraceBullet(const FVector& Start, const FVector& Direction, FRCMShotResult& Out) const
{
	// Step the bullet path in 20 ms segments: straight-line traces along a falling arc.
	// At 800 m/s that is 16 m per segment, about 10 traces for the full 150 m.
	// The hit is resolved at once (no flight time); flight time comes with sniper rifles.
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RCMBullet), true, this);
	Params.AddIgnoredActor(GetOwner());
	Params.bReturnPhysicalMaterial = true; // for surface-based penetration and impact sounds later

	const FVector Gravity(0.f, 0.f, GetWorld()->GetGravityZ() * BulletGravityScale);
	constexpr float Step = 0.02f;
	FVector Position = Start;
	FVector Velocity = Direction * MuzzleVelocity;
	float Travelled = 0.f;

	while (Travelled < MaxRange)
	{
		const FVector Next = Position + Velocity * Step + 0.5f * Gravity * Step * Step;
		FHitResult Hit;
		if (GetWorld()->LineTraceSingleByChannel(Hit, Position, Next, ECC_RCMWeapon, Params))
		{
			Out.bHit = true;
			Out.Hit = Hit;
			Out.End = Hit.ImpactPoint;
			Out.Distance = Travelled + static_cast<float>(Hit.Distance);
			return;
		}
		Travelled += static_cast<float>(FVector::Dist(Position, Next));
		Position = Next;
		Velocity += Gravity * Step;
	}
	Out.End = Position;
	Out.Distance = Travelled;
}

float ARCMWeapon::DamageAtDistance(float Distance) const
{
	const float Alpha = FMath::Clamp((Distance - FalloffStart) / FMath::Max(1.f, FalloffEnd - FalloffStart), 0.f, 1.f);
	return FMath::Lerp(DamageNear, DamageFar, Alpha);
}

void ARCMWeapon::StartReloadServer()
{
	if (bReloading || ReserveAmmo <= 0 || MagAmmo >= MaxMagFor(MagAmmo))
	{
		return;
	}
	const float Duration = MagAmmo == 0 ? EmptyReloadTime : TacticalReloadTime;
	bReloading = true;
	ReloadEndTime = GetWorld()->GetTimeSeconds() + Duration;
	GetWorldTimerManager().SetTimer(ReloadTimer, this, &ARCMWeapon::FinishReloadServer, Duration, false);

	if (IsLocalOwner())
	{
		bWantsToFire = false;
		if (ReloadSound)
		{
			UGameplayStatics::PlaySound2D(this, ReloadSound);
		}
	}
}

void ARCMWeapon::FinishReloadServer()
{
	if (!bReloading)
	{
		return;
	}
	GetWorldTimerManager().ClearTimer(ReloadTimer);
	const int32 Take = FMath::Min(MaxMagFor(MagAmmo) - MagAmmo, ReserveAmmo);
	MagAmmo += Take;
	ReserveAmmo -= Take;
	bReloading = false;
}
