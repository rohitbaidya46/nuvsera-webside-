#include "World/RCMTargetDummy.h"
#include "Core/RCMHelpers.h"
#include "Combat/RCMHealthComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "Engine/World.h"
#include "GameFramework/GameStateBase.h"
#include "GameFramework/PlayerController.h"
#include "Camera/PlayerCameraManager.h"
#include "Net/UnrealNetwork.h"
#include "UObject/ConstructorHelpers.h"
#include "TimerManager.h"

ARCMTargetDummy::ARCMTargetDummy()
{
	PrimaryActorTick.bCanEverTick = true;
	bReplicates = true;
	SetReplicateMovement(false);

	Capsule = CreateDefaultSubobject<UCapsuleComponent>(TEXT("Capsule"));
	Capsule->InitCapsuleSize(35.f, 88.f);
	Capsule->SetCollisionProfileName(UCollisionProfile::Pawn_ProfileName);
	Capsule->SetCollisionResponseToChannel(ECC_RCMWeapon, ECR_Ignore);
	SetRootComponent(Capsule);

	// Same hitbox layout as a standing player (see ARCMCharacter::UpdateHitboxes).
	HeadHitbox = CreateDefaultSubobject<USphereComponent>(TEXT("HeadHitbox"));
	HeadHitbox->SetupAttachment(Capsule);
	HeadHitbox->InitSphereRadius(13.f);
	HeadHitbox->SetRelativeLocation(FVector(0.f, 0.f, 70.f));
	HeadHitbox->ComponentTags.Add(RCMHelpers::HeadTag());
	RCMHelpers::ConfigureHitbox(HeadHitbox);

	BodyHitbox = CreateDefaultSubobject<UCapsuleComponent>(TEXT("BodyHitbox"));
	BodyHitbox->SetupAttachment(Capsule);
	BodyHitbox->InitCapsuleSize(28.f, 73.f);
	BodyHitbox->SetRelativeLocation(FVector(0.f, 0.f, -15.f));
	RCMHelpers::ConfigureHitbox(BodyHitbox);

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderMesh(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereMesh(TEXT("/Engine/BasicShapes/Sphere.Sphere"));

	BodyMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("BodyMesh"));
	BodyMesh->SetupAttachment(Capsule);
	BodyMesh->SetStaticMesh(CylinderMesh.Object);
	BodyMesh->SetRelativeScale3D(FVector(0.6f, 0.6f, 1.46f));
	BodyMesh->SetRelativeLocation(FVector(0.f, 0.f, -15.f));
	RCMHelpers::ConfigureCosmetic(BodyMesh);

	HeadMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("HeadMesh"));
	HeadMesh->SetupAttachment(Capsule);
	HeadMesh->SetStaticMesh(SphereMesh.Object);
	HeadMesh->SetRelativeScale3D(FVector(0.26f));
	HeadMesh->SetRelativeLocation(FVector(0.f, 0.f, 70.f));
	RCMHelpers::ConfigureCosmetic(HeadMesh);

	Label = CreateDefaultSubobject<UTextRenderComponent>(TEXT("Label"));
	Label->SetupAttachment(Capsule);
	Label->SetRelativeLocation(FVector(0.f, 0.f, 112.f));
	Label->SetHorizontalAlignment(EHTA_Center);
	Label->SetVerticalAlignment(EVRTA_TextCenter);
	Label->SetWorldSize(26.f);
	Label->SetTextRenderColor(FColor::White);
	Label->SetText(FText::FromString(TEXT("100")));

	Health = CreateDefaultSubobject<URCMHealthComponent>(TEXT("Health"));
}

void ARCMTargetDummy::BeginPlay()
{
	Super::BeginPlay();
	RCMHelpers::Tint(BodyMesh, FLinearColor(0.15f, 0.35f, 0.75f));
	RCMHelpers::Tint(HeadMesh, FLinearColor(0.95f, 0.85f, 0.2f));
	Health->OnHealthChanged.AddDynamic(this, &ARCMTargetDummy::HandleHealthChanged);

	if (HasAuthority())
	{
		Home = GetActorLocation();
		Health->OnDied.AddDynamic(this, &ARCMTargetDummy::HandleDied);
	}
}

void ARCMTargetDummy::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(ARCMTargetDummy, StrafeDistance);
	DOREPLIFETIME(ARCMTargetDummy, StrafeSpeed);
	DOREPLIFETIME(ARCMTargetDummy, Home);
	DOREPLIFETIME(ARCMTargetDummy, bDown);
}

void ARCMTargetDummy::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	// Label faces the local player's camera
	if (const APlayerController* PC = GetWorld()->GetFirstPlayerController())
	{
		if (PC->PlayerCameraManager)
		{
			const FVector ToCamera = PC->PlayerCameraManager->GetCameraLocation() - Label->GetComponentLocation();
			Label->SetWorldRotation(FRotator(0.f, ToCamera.Rotation().Yaw, 0.f));
		}
	}

	if (StrafeDistance > 0.f && !Home.IsZero())
	{
		const AGameStateBase* GameState = GetWorld()->GetGameState();
		const double Time = GameState ? GameState->GetServerWorldTimeSeconds() : GetWorld()->GetTimeSeconds();
		const double Omega = StrafeSpeed / FMath::Max(1.f, StrafeDistance);
		const float Offset = static_cast<float>(FMath::Sin(Time * Omega)) * StrafeDistance;
		SetActorLocation(FVector(Home) + GetActorRightVector() * Offset);
	}
}

void ARCMTargetDummy::HandleHealthChanged(float NewHealth, float MaxHealth)
{
	Label->SetText(FText::AsNumber(FMath::CeilToInt(NewHealth)));
}

void ARCMTargetDummy::HandleDied(AController* Killer, AActor* DamageCauser)
{
	bDown = true;
	OnRep_Down();
	GetWorldTimerManager().SetTimer(ResetTimer, this, &ARCMTargetDummy::StandUp, ResetTime, false);
}

void ARCMTargetDummy::StandUp()
{
	Health->ResetHealth();
	bDown = false;
	OnRep_Down();
}

void ARCMTargetDummy::OnRep_Down()
{
	const ECollisionEnabled::Type Hitboxes = bDown ? ECollisionEnabled::NoCollision : ECollisionEnabled::QueryOnly;
	HeadHitbox->SetCollisionEnabled(Hitboxes);
	BodyHitbox->SetCollisionEnabled(Hitboxes);
	BodyMesh->SetVisibility(!bDown);
	HeadMesh->SetVisibility(!bDown);
	Label->SetText(bDown ? FText::FromString(TEXT("DOWN")) : FText::AsNumber(FMath::CeilToInt(Health->GetHealth())));
}
