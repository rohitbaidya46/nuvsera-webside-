#include "Movement/RCMCharacterMovementComponent.h"
#include "Character/RCMCharacter.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/Character.h"
#include "GameFramework/RootMotionSource.h"
#include "Engine/World.h"

const FName URCMCharacterMovementComponent::MantleSourceName(TEXT("RCM_Mantle"));

// ============================================================================
// Saved move: what the client records for every move it sends, so the server can
// replay it and the client can replay its own moves after a server correction.
// ============================================================================
namespace
{
	class FSavedMove_RCM : public FSavedMove_Character
	{
	public:
		using Super = FSavedMove_Character;

		// Inputs (sent to the server as flags)
		uint8 Saved_bWantsToSprint : 1;
		uint8 Saved_bWantsToAim : 1;

		// State at the start of the move (restored on the client before a replay)
		uint8 Saved_bIsSliding : 1;
		float Saved_SlideTimeLeft = 0.f;
		float Saved_SlideCooldownLeft = 0.f;

		FSavedMove_RCM()
		{
			Saved_bWantsToSprint = 0;
			Saved_bWantsToAim = 0;
			Saved_bIsSliding = 0;
		}

		virtual void Clear() override
		{
			Super::Clear();
			Saved_bWantsToSprint = 0;
			Saved_bWantsToAim = 0;
			Saved_bIsSliding = 0;
			Saved_SlideTimeLeft = 0.f;
			Saved_SlideCooldownLeft = 0.f;
		}

		virtual uint8 GetCompressedFlags() const override
		{
			uint8 Result = Super::GetCompressedFlags();
			if (Saved_bWantsToSprint) { Result |= FLAG_Custom_0; }
			if (Saved_bWantsToAim) { Result |= FLAG_Custom_1; }
			return Result;
		}

		virtual bool CanCombineWith(const FSavedMovePtr& NewMove, ACharacter* InCharacter, float MaxDelta) const override
		{
			const FSavedMove_RCM* Other = static_cast<const FSavedMove_RCM*>(NewMove.Get());
			if (Saved_bWantsToSprint != Other->Saved_bWantsToSprint ||
				Saved_bWantsToAim != Other->Saved_bWantsToAim ||
				Saved_bIsSliding != Other->Saved_bIsSliding)
			{
				return false;
			}
			return Super::CanCombineWith(NewMove, InCharacter, MaxDelta);
		}

		virtual void SetMoveFor(ACharacter* C, float InDeltaTime, FVector const& NewAccel, FNetworkPredictionData_Client_Character& ClientData) override
		{
			Super::SetMoveFor(C, InDeltaTime, NewAccel, ClientData);
			if (const URCMCharacterMovementComponent* Move = Cast<URCMCharacterMovementComponent>(C->GetCharacterMovement()))
			{
				Saved_bWantsToSprint = Move->Safe_bWantsToSprint;
				Saved_bWantsToAim = Move->Safe_bWantsToAim;
				Saved_bIsSliding = Move->Safe_bIsSliding;
				Saved_SlideTimeLeft = Move->SlideTimeLeft;
				Saved_SlideCooldownLeft = Move->SlideCooldownLeft;
			}
		}

		virtual void PrepMoveFor(ACharacter* C) override
		{
			Super::PrepMoveFor(C);
			if (URCMCharacterMovementComponent* Move = Cast<URCMCharacterMovementComponent>(C->GetCharacterMovement()))
			{
				Move->Safe_bIsSliding = Saved_bIsSliding;
				Move->SlideTimeLeft = Saved_SlideTimeLeft;
				Move->SlideCooldownLeft = Saved_SlideCooldownLeft;
			}
		}
	};

	class FNetworkPredictionData_Client_RCM : public FNetworkPredictionData_Client_Character
	{
	public:
		using Super = FNetworkPredictionData_Client_Character;

		explicit FNetworkPredictionData_Client_RCM(const UCharacterMovementComponent& ClientMovement)
			: Super(ClientMovement)
		{
		}

		virtual FSavedMovePtr AllocateNewMove() override
		{
			return FSavedMovePtr(new FSavedMove_RCM());
		}
	};
}

// ============================================================================

URCMCharacterMovementComponent::URCMCharacterMovementComponent()
{
	MaxWalkSpeed = RCMWalkSpeed;
	MaxWalkSpeedCrouched = RCMCrouchSpeed;
	MaxAcceleration = 2600.f;          // reach full speed in about 0.2 s: responsive, not floaty
	BrakingDecelerationWalking = 2200.f;
	GroundFriction = 9.f;
	JumpZVelocity = 470.f;             // about 85 cm jump with GravityScale 1.3
	GravityScale = 1.3f;
	AirControl = 0.22f;
	BrakingDecelerationFalling = 0.f;
	MaxStepHeight = 45.f;
	SetWalkableFloorAngle(46.f);
	SetCrouchedHalfHeight(58.f);
	GetNavAgentPropertiesRef().bCanCrouch = true;
	bCanWalkOffLedgesWhenCrouching = true;
	bOrientRotationToMovement = false;  // first person: the body follows the camera's yaw
}

FNetworkPredictionData_Client* URCMCharacterMovementComponent::GetPredictionData_Client() const
{
	check(PawnOwner != nullptr);
	if (ClientPredictionData == nullptr)
	{
		URCMCharacterMovementComponent* MutableThis = const_cast<URCMCharacterMovementComponent*>(this);
		MutableThis->ClientPredictionData = new FNetworkPredictionData_Client_RCM(*this);
		MutableThis->ClientPredictionData->MaxSmoothNetUpdateDist = 92.f;
		MutableThis->ClientPredictionData->NoSmoothNetUpdateDist = 140.f;
	}
	return ClientPredictionData;
}

void URCMCharacterMovementComponent::UpdateFromCompressedFlags(uint8 Flags)
{
	Super::UpdateFromCompressedFlags(Flags);
	Safe_bWantsToSprint = (Flags & FSavedMove_Character::FLAG_Custom_0) != 0;
	Safe_bWantsToAim = (Flags & FSavedMove_Character::FLAG_Custom_1) != 0;

	// On the server, tell the character so other players see this one aiming.
	if (CharacterOwner && CharacterOwner->HasAuthority())
	{
		if (ARCMCharacter* RCMChar = Cast<ARCMCharacter>(CharacterOwner))
		{
			RCMChar->SetAimingFromServerMove(Safe_bWantsToAim);
		}
	}
}

// ----------------------------------------------------------------------------
// Speed
// ----------------------------------------------------------------------------

bool URCMCharacterMovementComponent::IsSprinting() const
{
	if (!Safe_bWantsToSprint || Safe_bWantsToAim || Safe_bIsSliding || IsCrouching() || !IsMovingOnGround() || !UpdatedComponent)
	{
		return false;
	}
	const FVector Facing = UpdatedComponent->GetForwardVector().GetSafeNormal2D();
	const FVector MoveDir = Acceleration.SizeSquared2D() > KINDA_SMALL_NUMBER ? Acceleration.GetSafeNormal2D() : Velocity.GetSafeNormal2D();
	if (MoveDir.IsNearlyZero())
	{
		return false;
	}
	const float Dot = static_cast<float>(FVector::DotProduct(Facing, MoveDir));
	return Dot >= FMath::Cos(FMath::DegreesToRadians(SprintMaxAngleDeg));
}

float URCMCharacterMovementComponent::GetMaxSpeed() const
{
	if (MovementMode == MOVE_Walking || MovementMode == MOVE_NavWalking)
	{
		if (Safe_bIsSliding)
		{
			return SlideMaxSpeed;
		}
		float Speed = IsCrouching() ? RCMCrouchSpeed : (IsSprinting() ? RCMSprintSpeed : RCMWalkSpeed);
		if (Safe_bWantsToAim)
		{
			Speed *= AimSpeedMultiplier;
		}
		return Speed;
	}
	return Super::GetMaxSpeed();
}

float URCMCharacterMovementComponent::GetMaxBrakingDeceleration() const
{
	if (Safe_bIsSliding && IsMovingOnGround())
	{
		return SlideBraking;
	}
	return Super::GetMaxBrakingDeceleration();
}

void URCMCharacterMovementComponent::CalcVelocity(float DeltaTime, float Friction, bool bFluid, float BrakingDeceleration)
{
	// While sliding, use the low slide friction instead of the normal ground friction.
	if (Safe_bIsSliding && IsMovingOnGround())
	{
		Super::CalcVelocity(DeltaTime, SlideFriction, bFluid, BrakingDeceleration);
		return;
	}
	Super::CalcVelocity(DeltaTime, Friction, bFluid, BrakingDeceleration);
}

bool URCMCharacterMovementComponent::CanCrouchInCurrentState() const
{
	return Super::CanCrouchInCurrentState() && !IsMantling();
}

// ----------------------------------------------------------------------------
// Per-move state: slide and mantle
// ----------------------------------------------------------------------------

void URCMCharacterMovementComponent::UpdateCharacterStateBeforeMovement(float DeltaSeconds)
{
	if (SlideCooldownLeft > 0.f)
	{
		SlideCooldownLeft = FMath::Max(0.f, SlideCooldownLeft - DeltaSeconds);
	}

	// A crouch press while sprinting fast becomes a slide. This runs before Super, which
	// then crouches the capsule as usual.
	if (!Safe_bIsSliding && bWantsToCrouch && !IsCrouching() && CanStartSlide())
	{
		EnterSlide();
	}

	if (Safe_bIsSliding)
	{
		SlideTimeLeft -= DeltaSeconds;
		const bool bTooSlow = Velocity.SizeSquared2D() < FMath::Square(SlideExitSpeed);
		if (SlideTimeLeft <= 0.f || bTooSlow || !IsMovingOnGround() || !bWantsToCrouch)
		{
			ExitSlide();
		}
		else
		{
			// No steering while sliding: input is ignored, friction slows the slide down.
			Acceleration = FVector::ZeroVector;

			// Slopes: accelerate downhill (zero on flat ground).
			if (CurrentFloor.IsWalkableFloor())
			{
				const FVector Downhill = FVector::VectorPlaneProject(FVector::DownVector, CurrentFloor.HitResult.ImpactNormal);
				Velocity += Downhill * SlideGravity * DeltaSeconds;
			}
		}
	}

	Super::UpdateCharacterStateBeforeMovement(DeltaSeconds);

	// The jump press already failed (the character's CanJumpInternal refuses a jump when a
	// mantle is possible), so the press is still pending here: mantle instead.
	if (CharacterOwner && CharacterOwner->bPressedJump && !IsMantling())
	{
		FVector Target;
		if (FindMantleTarget(Target))
		{
			StartMantle(Target);
		}
	}
}

void URCMCharacterMovementComponent::UpdateCharacterStateAfterMovement(float DeltaSeconds)
{
	Super::UpdateCharacterStateAfterMovement(DeltaSeconds);

	// The mantle ended: back to walking (falling if there is no floor).
	// RCM uses MOVE_Flying only for mantles.
	if (MovementMode == MOVE_Flying && !HasActiveMantleSource())
	{
		SetMovementMode(MOVE_Walking);
	}
}

bool URCMCharacterMovementComponent::CanStartSlide() const
{
	return Safe_bWantsToSprint
		&& !Safe_bWantsToAim
		&& SlideCooldownLeft <= 0.f
		&& IsMovingOnGround()
		&& Velocity.SizeSquared2D() >= FMath::Square(SlideMinEnterSpeed);
}

void URCMCharacterMovementComponent::EnterSlide()
{
	Safe_bIsSliding = true;
	SlideTimeLeft = SlideDuration;
	const FVector Dir = Velocity.GetSafeNormal2D();
	Velocity += Dir * SlideBoost;
	Velocity = Velocity.GetClampedToMaxSize2D(SlideMaxSpeed);
}

void URCMCharacterMovementComponent::ExitSlide()
{
	Safe_bIsSliding = false;
	SlideTimeLeft = 0.f;
	SlideCooldownLeft = SlideCooldown;
	// Still holding sprint: stand up and keep running (slide-to-sprint). Otherwise stay crouched.
	if (Safe_bWantsToSprint)
	{
		bWantsToCrouch = false;
	}
}

// ----------------------------------------------------------------------------
// Mantle
// ----------------------------------------------------------------------------

bool URCMCharacterMovementComponent::HasActiveMantleSource() const
{
	for (const TSharedPtr<FRootMotionSource>& Source : CurrentRootMotion.RootMotionSources)
	{
		if (Source.IsValid() && Source->InstanceName == MantleSourceName && !Source->Status.HasFlag(ERootMotionSourceStatusFlags::Finished))
		{
			return true;
		}
	}
	return false;
}

bool URCMCharacterMovementComponent::IsMantling() const
{
	return MovementMode == MOVE_Flying && HasActiveMantleSource();
}

bool URCMCharacterMovementComponent::CanMantleNow() const
{
	FVector Target;
	return FindMantleTarget(Target);
}

bool URCMCharacterMovementComponent::FindMantleTarget(FVector& OutTarget) const
{
	if (!CharacterOwner || !UpdatedComponent || IsCrouching())
	{
		return false;
	}
	if (MovementMode != MOVE_Walking && MovementMode != MOVE_NavWalking && MovementMode != MOVE_Falling)
	{
		return false;
	}

	const UWorld* World = GetWorld();
	const UCapsuleComponent* Capsule = CharacterOwner->GetCapsuleComponent();
	if (!World || !Capsule)
	{
		return false;
	}

	const float Radius = Capsule->GetScaledCapsuleRadius();
	const float HalfHeight = Capsule->GetScaledCapsuleHalfHeight();
	const FVector Location = UpdatedComponent->GetComponentLocation();
	const FVector Feet = Location - FVector(0.f, 0.f, HalfHeight);
	const FVector Forward = CharacterOwner->GetActorForwardVector().GetSafeNormal2D();
	if (Forward.IsNearlyZero())
	{
		return false;
	}

	const ECollisionChannel Channel = UpdatedComponent->GetCollisionObjectType();
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RCMMantle), false, CharacterOwner);
	FCollisionResponseParams Response;
	Capsule->InitSweepCollisionParams(Params, Response);

	// 1) A wall in front of us, sampled at three heights.
	FHitResult WallHit;
	bool bFoundWall = false;
	const float SampleHeights[3] = { MantleMinHeight + 5.f, (MantleMinHeight + MantleMaxHeight) * 0.5f, MantleMaxHeight - 10.f };
	for (const float Height : SampleHeights)
	{
		const FVector Start = Feet + FVector(0.f, 0.f, Height);
		const FVector End = Start + Forward * (Radius + MantleReach);
		if (World->LineTraceSingleByChannel(WallHit, Start, End, Channel, Params, Response)
			&& FMath::Abs(WallHit.ImpactNormal.Z) < 0.35
			&& !Cast<APawn>(WallHit.GetActor()))
		{
			bFoundWall = true;
			break;
		}
	}
	if (!bFoundWall)
	{
		return false;
	}

	// 2) The top: trace down just past the wall face.
	const FVector WallNormal = FVector(WallHit.ImpactNormal.X, WallHit.ImpactNormal.Y, 0.f).GetSafeNormal();
	const FVector Inside = WallHit.ImpactPoint - WallNormal * MantleInset;
	const FVector DownStart(Inside.X, Inside.Y, Feet.Z + MantleMaxHeight + 1.f);
	const FVector DownEnd(Inside.X, Inside.Y, Feet.Z + MantleMinHeight - 1.f);
	FHitResult TopHit;
	if (!World->LineTraceSingleByChannel(TopHit, DownStart, DownEnd, Channel, Params, Response)
		|| TopHit.bStartPenetrating
		|| TopHit.ImpactNormal.Z < GetWalkableFloorZ()
		|| Cast<APawn>(TopHit.GetActor()))
	{
		return false;
	}
	const float LedgeHeight = static_cast<float>(TopHit.ImpactPoint.Z - Feet.Z);
	if (LedgeHeight < MantleMinHeight || LedgeHeight > MantleMaxHeight)
	{
		return false;
	}

	// 3) The standing capsule must fit on top.
	const FVector Target = TopHit.ImpactPoint + FVector(0.f, 0.f, HalfHeight + 2.f);
	const FCollisionShape Shape = FCollisionShape::MakeCapsule(Radius, HalfHeight);
	if (World->OverlapBlockingTestByChannel(Target, FQuat::Identity, Channel, Shape, Params, Response))
	{
		return false;
	}

	// 4) Head room: nothing above us on the way up.
	if (Target.Z > Location.Z)
	{
		const FVector Up(Location.X, Location.Y, Target.Z);
		const FCollisionShape Thin = FCollisionShape::MakeCapsule(Radius - 2.f, HalfHeight);
		FHitResult Ceiling;
		if (World->SweepSingleByChannel(Ceiling, Location, Up, FQuat::Identity, Channel, Thin, Params, Response))
		{
			return false;
		}
	}

	OutTarget = Target;
	return true;
}

void URCMCharacterMovementComponent::StartMantle(const FVector& Target)
{
	if (Safe_bIsSliding)
	{
		ExitSlide();
	}

	const FVector Start = UpdatedComponent->GetComponentLocation();
	const float Rise = FMath::Max(0.f, static_cast<float>(Target.Z - Start.Z));
	const float Duration = FMath::Clamp(MantleBaseTime + Rise / MantleRiseSpeed, 0.2f, 0.8f);

	// A straight move to the ledge. The capsule slides up the wall face until it clears
	// the edge, then moves forward on top: no animation needed for the prototype.
	TSharedPtr<FRootMotionSource_MoveToForce> MoveTo = MakeShared<FRootMotionSource_MoveToForce>();
	MoveTo->InstanceName = MantleSourceName;
	MoveTo->AccumulateMode = ERootMotionAccumulateMode::Override;
	MoveTo->Priority = 500;
	MoveTo->Duration = Duration;
	MoveTo->StartLocation = Start;
	MoveTo->TargetLocation = Target;
	MoveTo->bRestrictSpeedToExpected = false;
	MoveTo->FinishVelocityParams.Mode = ERootMotionFinishVelocityMode::SetVelocity;
	MoveTo->FinishVelocityParams.SetVelocity = FVector::ZeroVector;

	Velocity = FVector::ZeroVector;
	SetMovementMode(MOVE_Flying);
	ApplyRootMotionSource(MoveTo);
}
