#include "Character/RCMCharacter.h"
#include "RCM.h"
#include "Core/RCMHelpers.h"
#include "Movement/RCMCharacterMovementComponent.h"
#include "Combat/RCMHealthComponent.h"
#include "Weapons/RCMWeapon.h"
#include "Input/RCMInputSet.h"
#include "Game/RCMGameMode.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/LocalPlayer.h"
#include "Engine/World.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputActionValue.h"
#include "GameFramework/PlayerController.h"
#include "Net/UnrealNetwork.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	constexpr float StandingHalfHeight = 88.f;
}

ARCMCharacter::ARCMCharacter(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer.SetDefaultSubobjectClass<URCMCharacterMovementComponent>(ACharacter::CharacterMovementComponentName))
{
	PrimaryActorTick.bCanEverTick = true;

	RCMMovement = Cast<URCMCharacterMovementComponent>(GetCharacterMovement());

	// Capsule: blocks movement, ignores bullets (the hitboxes take them).
	GetCapsuleComponent()->InitCapsuleSize(35.f, StandingHalfHeight);
	GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_RCMWeapon, ECR_Ignore);

	// First person: the body turns with the camera's yaw.
	bUseControllerRotationYaw = true;
	bUseControllerRotationPitch = false;
	bUseControllerRotationRoll = false;
	BaseEyeHeight = StandingEyeHeight;
	CrouchedEyeHeight = 34.f;

	FirstPersonCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FirstPersonCamera"));
	FirstPersonCamera->SetupAttachment(GetCapsuleComponent());
	FirstPersonCamera->SetRelativeLocation(FVector(0.f, 0.f, StandingEyeHeight));
	FirstPersonCamera->bUsePawnControlRotation = true;
	FirstPersonCamera->SetFieldOfView(DefaultFOV);

	// Third-person body for other players. Keeps animating even when the owner can't see it,
	// because the first-person body and the shadow depend on it.
	GetMesh()->SetOwnerNoSee(true);
	GetMesh()->bCastHiddenShadow = true;
	GetMesh()->SetCollisionResponseToChannel(ECC_RCMWeapon, ECR_Ignore);
	GetMesh()->VisibilityBasedAnimTickOption = EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
	GetMesh()->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -StandingHalfHeight), FRotator(0.f, -90.f, 0.f));

	// First-person body (same mesh, head hidden, only the owner sees it).
	FirstPersonBody = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("FirstPersonBody"));
	FirstPersonBody->SetupAttachment(GetMesh());
	FirstPersonBody->SetOnlyOwnerSee(true);
	FirstPersonBody->SetCastShadow(false);
	RCMHelpers::ConfigureCosmetic(FirstPersonBody);

	// Hitboxes
	HeadHitbox = CreateDefaultSubobject<USphereComponent>(TEXT("HeadHitbox"));
	HeadHitbox->SetupAttachment(GetCapsuleComponent());
	HeadHitbox->InitSphereRadius(13.f);
	HeadHitbox->ComponentTags.Add(RCMHelpers::HeadTag());
	RCMHelpers::ConfigureHitbox(HeadHitbox);

	BodyHitbox = CreateDefaultSubobject<UCapsuleComponent>(TEXT("BodyHitbox"));
	BodyHitbox->SetupAttachment(GetCapsuleComponent());
	BodyHitbox->InitCapsuleSize(28.f, 70.f);
	RCMHelpers::ConfigureHitbox(BodyHitbox);

	// Stand-in shapes shown to other players until a real character mesh is assigned.
	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));

	StandInBody = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("StandInBody"));
	StandInBody->SetupAttachment(GetCapsuleComponent());
	StandInBody->SetStaticMesh(CylinderMesh.Object);
	StandInBody->SetOwnerNoSee(true);
	StandInBody->bCastHiddenShadow = true;
	RCMHelpers::ConfigureCosmetic(StandInBody);

	StandInHead = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("StandInHead"));
	StandInHead->SetupAttachment(GetCapsuleComponent());
	StandInHead->SetStaticMesh(SphereMesh.Object);
	StandInHead->SetOwnerNoSee(true);
	StandInHead->bCastHiddenShadow = true;
	RCMHelpers::ConfigureCosmetic(StandInHead);

	Health = CreateDefaultSubobject<URCMHealthComponent>(TEXT("Health"));

	DefaultWeaponClass = ARCMWeapon::StaticClass();
	WeaponHandOffset = FTransform(FRotator(0.f, 90.f, 0.f), FVector(-2.f, 6.f, 2.f));

	UpdateHitboxes(false);
}

void ARCMCharacter::BeginPlay()
{
	Super::BeginPlay();

	SetupBodyMeshes();
	UpdateHitboxes(bIsCrouched);
	FirstPersonCamera->SetFieldOfView(DefaultFOV);
	RCMHelpers::Tint(StandInBody, FLinearColor(0.85f, 0.35f, 0.08f));
	RCMHelpers::Tint(StandInHead, FLinearColor(0.95f, 0.75f, 0.55f));

	if (HasAuthority())
	{
		Health->OnDied.AddDynamic(this, &ARCMCharacter::HandleDeath);

		if (DefaultWeaponClass)
		{
			FActorSpawnParameters Params;
			Params.Owner = this;
			Params.Instigator = this;
			Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
			Weapon = GetWorld()->SpawnActor<ARCMWeapon>(DefaultWeaponClass, GetActorTransform(), Params);
			OnRep_Weapon();
		}
	}
}

void ARCMCharacter::Destroyed()
{
	if (HasAuthority() && Weapon)
	{
		Weapon->Destroy();
	}
	Super::Destroyed();
}

void ARCMCharacter::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(ARCMCharacter, Weapon);
	DOREPLIFETIME(ARCMCharacter, bIsDead);
	DOREPLIFETIME_CONDITION(ARCMCharacter, bAimingRep, COND_SkipOwner);
}

void ARCMCharacter::SetupBodyMeshes()
{
	USkeletalMesh* BodyMesh = GetMesh()->GetSkeletalMeshAsset();
	const bool bHasBody = BodyMesh != nullptr;

	StandInBody->SetVisibility(!bHasBody);
	StandInHead->SetVisibility(!bHasBody);
	FirstPersonBody->SetVisibility(bHasBody);

	if (bHasBody)
	{
		// The first-person body runs its own copy of the same Anim Blueprint. It gets the same
		// character inputs, so it plays the same pose, and its head bone can be hidden on its own.
		FirstPersonBody->SetSkeletalMeshAsset(BodyMesh);
		FirstPersonBody->SetAnimInstanceClass(GetMesh()->GetAnimClass());
		if (FirstPersonHiddenBone != NAME_None)
		{
			FirstPersonBody->HideBoneByName(FirstPersonHiddenBone, EPhysBodyOp::PBO_None);
		}
	}
}

void ARCMCharacter::UpdateHitboxes(bool bCrouched)
{
	const float HalfHeight = bCrouched && RCMMovement ? RCMMovement->GetCrouchedHalfHeight() : StandingHalfHeight;

	// Head near the top of the capsule, body from the feet to the neck.
	const float HeadZ = HalfHeight - 18.f;
	const float BodyTop = HeadZ - 12.f;
	const float BodyBottom = -HalfHeight;
	const float BodyHalf = (BodyTop - BodyBottom) * 0.5f;

	HeadHitbox->SetRelativeLocation(FVector(0.f, 0.f, HeadZ));
	BodyHitbox->SetCapsuleHalfHeight(BodyHalf);
	BodyHitbox->SetRelativeLocation(FVector(0.f, 0.f, (BodyTop + BodyBottom) * 0.5f));

	// Stand-ins: the basic cylinder is 100 cm tall and wide, the sphere 100 cm across.
	StandInBody->SetRelativeScale3D(FVector(0.6f, 0.6f, (BodyTop - BodyBottom) / 100.f));
	StandInBody->SetRelativeLocation(FVector(0.f, 0.f, (BodyTop + BodyBottom) * 0.5f));
	StandInHead->SetRelativeScale3D(FVector(0.26f));
	StandInHead->SetRelativeLocation(FVector(0.f, 0.f, HeadZ));
}

USceneComponent* ARCMCharacter::GetThirdPersonWeaponParent(FName& OutSocket, FTransform& OutRelative) const
{
	if (GetMesh()->GetSkeletalMeshAsset())
	{
		OutSocket = WeaponHandSocket;
		OutRelative = WeaponHandOffset;
		return GetMesh();
	}
	OutSocket = NAME_None;
	OutRelative = FTransform(FRotator::ZeroRotator, FVector(32.f, 20.f, 18.f));
	return GetCapsuleComponent();
}

// ----------------------------------------------------------------------------
// State
// ----------------------------------------------------------------------------

bool ARCMCharacter::IsSprinting() const
{
	if (!RCMMovement)
	{
		return false;
	}
	// Other players' characters don't get our move flags: infer sprint from speed.
	if (GetLocalRole() == ROLE_SimulatedProxy)
	{
		return !bIsCrouched && RCMMovement->IsMovingOnGround() && GetVelocity().Size2D() > RCMMovement->RCMWalkSpeed + 40.f;
	}
	return RCMMovement->IsSprinting();
}

bool ARCMCharacter::IsSliding() const
{
	if (!RCMMovement)
	{
		return false;
	}
	if (GetLocalRole() == ROLE_SimulatedProxy)
	{
		return bIsCrouched && RCMMovement->IsMovingOnGround() && GetVelocity().Size2D() > RCMMovement->RCMCrouchSpeed + 120.f;
	}
	return RCMMovement->IsSliding();
}

bool ARCMCharacter::IsMantling() const
{
	return RCMMovement && RCMMovement->IsMantling();
}

bool ARCMCharacter::IsAiming() const
{
	if (bIsDead || !RCMMovement)
	{
		return false;
	}
	if (GetLocalRole() == ROLE_SimulatedProxy)
	{
		return bAimingRep;
	}
	return RCMMovement->WantsToAim();
}

float ARCMCharacter::GetTimeSinceSprintEnd() const
{
	if (bWasSprinting)
	{
		return 0.f;
	}
	return GetWorld()->GetTimeSeconds() - LastSprintEndTime;
}

void ARCMCharacter::SetAimingFromServerMove(bool bAiming)
{
	bAimingRep = bAiming;
}

void ARCMCharacter::NotifyHitConfirmed(bool bHead, bool bKill, float Damage)
{
	LastHitConfirmTime = GetWorld()->GetTimeSeconds();
	bLastHitHead = bHead;
	bLastHitKill = bKill;
	LastHitDamage = Damage;
}

// ----------------------------------------------------------------------------
// Tick: camera, ADS and sprint blending
// ----------------------------------------------------------------------------

void ARCMCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	const bool bSprintingNow = IsSprinting();
	if (bWasSprinting && !bSprintingNow)
	{
		LastSprintEndTime = GetWorld()->GetTimeSeconds();
	}
	bWasSprinting = bSprintingNow;

	const float AdsTime = Weapon ? FMath::Max(0.05f, Weapon->AdsTime) : 0.22f;
	const float AimTarget = (IsAiming() && !bSprintingNow && !IsMantling()) ? 1.f : 0.f;
	AimAlpha = FMath::FInterpConstantTo(AimAlpha, AimTarget, DeltaSeconds, 1.f / AdsTime);
	SprintAlpha = FMath::FInterpTo(SprintAlpha, bSprintingNow ? 1.f : 0.f, DeltaSeconds, 10.f);

	// The listen-server host doesn't send moves, so set its replicated aim state here.
	if (HasAuthority() && IsLocallyControlled() && RCMMovement)
	{
		bAimingRep = RCMMovement->WantsToAim();
	}

	if (!IsLocallyControlled())
	{
		return;
	}

	// Toggle sprint switches off when you stop moving.
	if (bToggleSprint && bSprintHeld && RCMMovement && RCMMovement->GetCurrentAcceleration().IsNearlyZero())
	{
		bSprintHeld = false;
		UpdateSprintIntent();
	}

	// Smooth camera height when crouching or standing up.
	CrouchEyeOffset = FMath::FInterpTo(CrouchEyeOffset, 0.f, DeltaSeconds, CrouchCameraSpeed);
	FirstPersonCamera->SetRelativeLocation(FVector(0.f, 0.f, BaseEyeHeight + CrouchEyeOffset));

	// Field of view: narrower when aiming, slightly wider when sprinting.
	const float AdsFOV = Weapon ? Weapon->AdsFOV : DefaultFOV * 0.8f;
	FirstPersonCamera->SetFieldOfView(FMath::Lerp(DefaultFOV, AdsFOV, AimAlpha) + SprintAlpha * 4.f);
}

// ----------------------------------------------------------------------------
// Crouch, jump and mantle hooks
// ----------------------------------------------------------------------------

void ARCMCharacter::OnStartCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust)
{
	Super::OnStartCrouch(HalfHeightAdjust, ScaledHalfHeightAdjust);
	// The capsule dropped and the eye height changed in one frame: start the camera where it
	// was and let Tick ease it down.
	CrouchEyeOffset += StandingEyeHeight - CrouchedEyeHeight + ScaledHalfHeightAdjust;
	UpdateHitboxes(true);
}

void ARCMCharacter::OnEndCrouch(float HalfHeightAdjust, float ScaledHalfHeightAdjust)
{
	Super::OnEndCrouch(HalfHeightAdjust, ScaledHalfHeightAdjust);
	CrouchEyeOffset += CrouchedEyeHeight - StandingEyeHeight - ScaledHalfHeightAdjust;
	UpdateHitboxes(false);
}

bool ARCMCharacter::CanJumpInternal_Implementation() const
{
	if (bIsDead || !RCMMovement || RCMMovement->IsMantling())
	{
		return false;
	}
	// Facing a ledge: the jump press becomes a mantle (handled by the movement component).
	if (RCMMovement->CanMantleNow())
	{
		return false;
	}
	// Jumping out of a slide is allowed even though the capsule is crouched.
	if (bIsCrouched && RCMMovement->IsSliding())
	{
		return JumpIsAllowedInternal();
	}
	return Super::CanJumpInternal_Implementation();
}

void ARCMCharacter::OnJumped_Implementation()
{
	Super::OnJumped_Implementation();
	// Slide jump: stand up in the air.
	if (bIsCrouched || (RCMMovement && RCMMovement->bWantsToCrouch))
	{
		UnCrouch();
	}
}

// ----------------------------------------------------------------------------
// Death
// ----------------------------------------------------------------------------

void ARCMCharacter::HandleDeath(AController* Killer, AActor* DamageCauser)
{
	if (bIsDead)
	{
		return;
	}
	bIsDead = true;
	OnRep_IsDead();

	if (ARCMGameMode* GameMode = GetWorld()->GetAuthGameMode<ARCMGameMode>())
	{
		GameMode->OnPlayerDied(GetController(), Killer);
	}
	SetLifeSpan(6.f);
}

void ARCMCharacter::OnRep_IsDead()
{
	if (!bIsDead)
	{
		return;
	}

	if (Weapon)
	{
		Weapon->OnOwnerDied();
	}
	bSprintHeld = bAimHeld = bFireHeld = false;
	UpdateSprintIntent();

	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	HeadHitbox->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	BodyHitbox->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	if (GetMesh()->GetSkeletalMeshAsset())
	{
		// Ragdoll, visible to the owner too (the camera stays on the body until respawn).
		FirstPersonBody->SetVisibility(false);
		GetMesh()->SetOwnerNoSee(false);
		GetMesh()->SetCollisionProfileName(TEXT("Ragdoll"));
		GetMesh()->SetSimulatePhysics(true);
	}
	else
	{
		// Stand-in: tip over.
		StandInBody->SetOwnerNoSee(false);
		StandInBody->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -60.f), FRotator(90.f, 0.f, 0.f));
		StandInHead->SetVisibility(false);
	}

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (IsLocallyControlled())
		{
			DisableInput(PC);
		}
	}
}

void ARCMCharacter::OnRep_Weapon()
{
	if (Weapon)
	{
		Weapon->Equip(this);
	}
}

// ----------------------------------------------------------------------------
// Input
// ----------------------------------------------------------------------------

void ARCMCharacter::EnsureInputSet()
{
	if (!InputSet)
	{
		InputSet = URCMInputSet::CreateDefault(this);
	}
}

void ARCMCharacter::PawnClientRestart()
{
	Super::PawnClientRestart();
	EnsureInputSet();

	if (const APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Subsystem->ClearAllMappings();
			Subsystem->AddMappingContext(InputSet->MappingContext, 0);
		}
	}
}

void ARCMCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	EnsureInputSet();

	UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!Input)
	{
		UE_LOG(LogRCM, Error, TEXT("RCM needs Enhanced Input. Check DefaultInputComponentClass in Config/DefaultInput.ini."));
		return;
	}

	Input->BindAction(InputSet->Move, ETriggerEvent::Triggered, this, &ARCMCharacter::Input_Move);
	Input->BindAction(InputSet->Look, ETriggerEvent::Triggered, this, &ARCMCharacter::Input_Look);
	Input->BindAction(InputSet->LookStick, ETriggerEvent::Triggered, this, &ARCMCharacter::Input_LookStick);
	Input->BindAction(InputSet->Jump, ETriggerEvent::Started, this, &ARCMCharacter::Input_JumpStarted);
	Input->BindAction(InputSet->Jump, ETriggerEvent::Completed, this, &ARCMCharacter::Input_JumpCompleted);
	Input->BindAction(InputSet->Crouch, ETriggerEvent::Started, this, &ARCMCharacter::Input_CrouchStarted);
	Input->BindAction(InputSet->Crouch, ETriggerEvent::Completed, this, &ARCMCharacter::Input_CrouchCompleted);
	Input->BindAction(InputSet->Sprint, ETriggerEvent::Started, this, &ARCMCharacter::Input_SprintStarted);
	Input->BindAction(InputSet->Sprint, ETriggerEvent::Completed, this, &ARCMCharacter::Input_SprintCompleted);
	Input->BindAction(InputSet->Fire, ETriggerEvent::Started, this, &ARCMCharacter::Input_FireStarted);
	Input->BindAction(InputSet->Fire, ETriggerEvent::Completed, this, &ARCMCharacter::Input_FireCompleted);
	Input->BindAction(InputSet->Aim, ETriggerEvent::Started, this, &ARCMCharacter::Input_AimStarted);
	Input->BindAction(InputSet->Aim, ETriggerEvent::Completed, this, &ARCMCharacter::Input_AimCompleted);
	Input->BindAction(InputSet->Reload, ETriggerEvent::Started, this, &ARCMCharacter::Input_Reload);
}

void ARCMCharacter::Input_Move(const FInputActionValue& Value)
{
	if (bIsDead)
	{
		return;
	}
	const FVector2D Axis = Value.Get<FVector2D>();
	AddMovementInput(GetActorForwardVector(), static_cast<float>(Axis.Y));
	AddMovementInput(GetActorRightVector(), static_cast<float>(Axis.X));
}

void ARCMCharacter::Input_Look(const FInputActionValue& Value)
{
	// Raw mouse counts times sensitivity. No smoothing, no acceleration.
	const FVector2D Delta = Value.Get<FVector2D>();
	const float Scale = MouseSensitivity * FMath::Lerp(1.f, AdsSensitivityMultiplier, AimAlpha);
	ApplyLook(static_cast<float>(Delta.X) * Scale, static_cast<float>(Delta.Y) * Scale);
}

void ARCMCharacter::Input_LookStick(const FInputActionValue& Value)
{
	FVector2D Stick = Value.Get<FVector2D>();
	const float Magnitude = static_cast<float>(Stick.Size());
	if (Magnitude <= KINDA_SMALL_NUMBER)
	{
		return;
	}
	// Response curve: small stick moves give fine aim, full stick gives the full turn rate.
	// Aim assist (slowdown and rotation near targets) is added in a later task.
	const float Curved = FMath::Pow(FMath::Min(Magnitude, 1.f), StickExponent);
	Stick = Stick / Magnitude * Curved;
	const float DeltaTime = GetWorld()->GetDeltaSeconds();
	const float Scale = FMath::Lerp(1.f, AdsSensitivityMultiplier, AimAlpha);
	ApplyLook(static_cast<float>(Stick.X) * StickYawRate * DeltaTime * Scale,
		static_cast<float>(Stick.Y) * StickPitchRate * DeltaTime * Scale);
}

void ARCMCharacter::ApplyLook(float DeltaYaw, float DeltaPitch)
{
	if (bIsDead || !Controller)
	{
		return;
	}
	if (bInvertY)
	{
		DeltaPitch = -DeltaPitch;
	}
	// Set the control rotation directly (positive pitch = look up). This skips the engine's
	// legacy input scales, so the sensitivity is exactly degrees per count.
	FRotator Rotation = Controller->GetControlRotation();
	Rotation.Yaw += DeltaYaw;
	Rotation.Pitch = FMath::Clamp(FRotator::NormalizeAxis(Rotation.Pitch) + DeltaPitch, -89.f, 89.f);
	Controller->SetControlRotation(Rotation);

	if (Weapon)
	{
		Weapon->NotifyPlayerLook(DeltaPitch, DeltaYaw);
	}
}

void ARCMCharacter::Input_JumpStarted()
{
	if (bIsDead)
	{
		return;
	}
	// Jump while crouched (not sliding) stands up first, as in most shooters.
	if (bIsCrouched && !IsSliding())
	{
		UnCrouch();
		return;
	}
	Jump();
}

void ARCMCharacter::Input_JumpCompleted()
{
	StopJumping();
}

void ARCMCharacter::Input_CrouchStarted()
{
	if (bIsDead || !RCMMovement)
	{
		return;
	}
	const bool bCrouchingOrWants = bIsCrouched || RCMMovement->bWantsToCrouch;
	if (bToggleCrouch && bCrouchingOrWants)
	{
		UnCrouch();
	}
	else
	{
		// While sprinting fast this starts a slide (see the movement component).
		Crouch();
	}
}

void ARCMCharacter::Input_CrouchCompleted()
{
	if (!bToggleCrouch)
	{
		UnCrouch();
	}
}

void ARCMCharacter::Input_SprintStarted()
{
	if (bIsDead)
	{
		return;
	}
	bSprintHeld = bToggleSprint ? !bSprintHeld : true;
	if (bSprintHeld)
	{
		// Sprint from crouch: stand up. Sprint cancels ADS.
		if (bIsCrouched && !IsSliding())
		{
			UnCrouch();
		}
		if (!bToggleAim)
		{
			bAimHeld = false;
			if (RCMMovement)
			{
				RCMMovement->SetAimInput(false);
			}
		}
	}
	UpdateSprintIntent();
}

void ARCMCharacter::Input_SprintCompleted()
{
	if (!bToggleSprint)
	{
		bSprintHeld = false;
	}
	UpdateSprintIntent();
}

void ARCMCharacter::Input_FireStarted()
{
	if (bIsDead)
	{
		return;
	}
	bFireHeld = true;
	bSprintHeld = false; // shooting stops the sprint (the weapon waits for the sprint-to-fire time)
	UpdateSprintIntent();
	if (Weapon)
	{
		Weapon->StartFire();
	}
}

void ARCMCharacter::Input_FireCompleted()
{
	bFireHeld = false;
	UpdateSprintIntent();
	if (Weapon)
	{
		Weapon->StopFire();
	}
}

void ARCMCharacter::Input_AimStarted()
{
	if (bIsDead || !RCMMovement)
	{
		return;
	}
	bAimHeld = bToggleAim ? !bAimHeld : true;
	if (bAimHeld)
	{
		bSprintHeld = false;
	}
	RCMMovement->SetAimInput(bAimHeld);
	UpdateSprintIntent();
}

void ARCMCharacter::Input_AimCompleted()
{
	if (bToggleAim || !RCMMovement)
	{
		return;
	}
	bAimHeld = false;
	RCMMovement->SetAimInput(false);
	UpdateSprintIntent();
}

void ARCMCharacter::Input_Reload()
{
	if (!bIsDead && Weapon)
	{
		Weapon->Reload();
	}
}

void ARCMCharacter::UpdateSprintIntent()
{
	if (RCMMovement)
	{
		RCMMovement->SetSprintInput(bSprintHeld && !bAimHeld && !bFireHeld && !bIsDead);
	}
}
