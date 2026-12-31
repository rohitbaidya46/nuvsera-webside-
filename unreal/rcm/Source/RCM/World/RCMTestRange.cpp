#include "World/RCMTestRange.h"
#include "World/RCMTargetDummy.h"
#include "Core/RCMHelpers.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "Engine/World.h"
#include "UObject/ConstructorHelpers.h"

ARCMTestRange::ARCMTestRange()
{
	PrimaryActorTick.bCanEverTick = false;
	bReplicates = true;
	bAlwaysRelevant = true;
	SetReplicateMovement(false);

	SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Root")));

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	CubeMesh = Cube.Object;
}

UStaticMeshComponent* ARCMTestRange::AddBox(const FVector& Center, const FVector& Size, const FLinearColor& Color, const FRotator& Rotation)
{
	UStaticMeshComponent* Box = NewObject<UStaticMeshComponent>(this);
	Box->SetupAttachment(GetRootComponent());
	Box->SetStaticMesh(CubeMesh);
	Box->SetRelativeLocationAndRotation(FloorOffset() + Center, Rotation);
	Box->SetRelativeScale3D(Size / 100.f);
	Box->SetCollisionProfileName(UCollisionProfile::BlockAll_ProfileName);
	Box->RegisterComponent();
	RCMHelpers::Tint(Box, Color);
	Built.Add(Box);
	return Box;
}

void ARCMTestRange::AddLabel(const FVector& Location, const FString& Text, float Size)
{
	UTextRenderComponent* Label = NewObject<UTextRenderComponent>(this);
	Label->SetupAttachment(GetRootComponent());
	Label->SetRelativeLocationAndRotation(FloorOffset() + Location, FRotator(0.f, 180.f, 0.f)); // faces the spawn
	Label->SetHorizontalAlignment(EHTA_Center);
	Label->SetWorldSize(Size);
	Label->SetTextRenderColor(FColor(255, 230, 160));
	Label->SetText(FText::FromString(Text));
	Label->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Label->RegisterComponent();
	Built.Add(Label);
}

void ARCMTestRange::SpawnDummy(const FVector& FloorLocation, float StrafeDistance)
{
	FActorSpawnParameters Params;
	Params.Owner = this;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	const FVector Location = GetActorLocation() + FloorOffset() + FloorLocation + FVector(0.f, 0.f, 89.f);
	if (ARCMTargetDummy* Dummy = GetWorld()->SpawnActor<ARCMTargetDummy>(ARCMTargetDummy::StaticClass(), Location, FRotator(0.f, 180.f, 0.f), Params))
	{
		Dummy->StrafeDistance = StrafeDistance;
	}
}

void ARCMTestRange::BeginPlay()
{
	Super::BeginPlay();

	// Floor coordinates: X forward from the spawn (spawn is at X = -1500), Y right, top of floor at Z = 0.
	const FLinearColor Floor(0.32f, 0.33f, 0.35f);
	const FLinearColor Lane(0.9f, 0.75f, 0.2f);
	const FLinearColor Wall(0.55f, 0.52f, 0.48f);
	const FLinearColor Ledge(0.25f, 0.45f, 0.30f);
	const FLinearColor TooTall(0.65f, 0.18f, 0.15f);
	const FLinearColor Cover(0.45f, 0.36f, 0.25f);
	const FLinearColor Ramp(0.30f, 0.38f, 0.55f);

	// Floor, 1 cm above Z = 0 so it never fights with a template level's floor.
	AddBox(FVector(1400.f, 0.f, -9.f), FVector(6400.f, 3200.f, 20.f), Floor);

	// ---- Target lane (straight ahead) ----
	AddBox(FVector(1400.f, -160.f, 1.5f), FVector(5600.f, 8.f, 1.f), Lane);
	AddBox(FVector(1400.f, 160.f, 1.5f), FVector(5600.f, 8.f, 1.f), Lane);
	AddBox(FVector(4300.f, 0.f, 300.f), FVector(60.f, 3200.f, 600.f), Wall); // back wall stops bullets
	AddLabel(FVector(-500.f, 0.f, 230.f), TEXT("10 m"));
	AddLabel(FVector(1000.f, 0.f, 230.f), TEXT("25 m"));
	AddLabel(FVector(3500.f, 0.f, 230.f), TEXT("50 m"));

	// ---- Cover ----
	AddBox(FVector(-900.f, 380.f, 55.f), FVector(100.f, 180.f, 110.f), Cover);   // waist-high (mantle and lean later)
	AddBox(FVector(-900.f, -380.f, 100.f), FVector(100.f, 100.f, 200.f), Cover); // full height
	AddBox(FVector(400.f, 0.f, 50.f), FVector(80.f, 220.f, 100.f), Cover);

	// ---- Mantle ledges (left side) ----
	const float Heights[6] = { 40.f, 70.f, 100.f, 140.f, 180.f, 230.f };
	for (int32 i = 0; i < 6; ++i)
	{
		const float X = -1300.f + i * 320.f;
		const float H = Heights[i];
		AddBox(FVector(X, -1000.f, H * 0.5f), FVector(160.f, 260.f, H), H > 200.f ? TooTall : Ledge);
		const FString Text = H < 46.f ? FString::Printf(TEXT("%.0f cm step"), H)
			: (H > 200.f ? FString::Printf(TEXT("%.0f cm too tall"), H) : FString::Printf(TEXT("%.0f cm"), H));
		AddLabel(FVector(X - 90.f, -1000.f, H + 30.f), Text, 26.f);
	}

	// ---- Slide lane (right side): flat run-up, ramp and platform ----
	AddBox(FVector(-200.f, 1100.f, 1.5f), FVector(2200.f, 8.f, 1.f), Lane);
	AddLabel(FVector(-800.f, 1100.f, 120.f), TEXT("slide lane"), 30.f);
	AddBox(FVector(500.f, 1100.f, 125.f), FVector(1200.f, 300.f, 20.f), Ramp, FRotator(12.f, 0.f, 0.f));
	AddBox(FVector(1287.f, 1100.f, 125.f), FVector(400.f, 300.f, 250.f), Ramp);
	AddLabel(FVector(1287.f, 1100.f, 300.f), TEXT("slide down the ramp"), 26.f);

	// ---- Dummies (server only; they replicate) ----
	if (HasAuthority())
	{
		SpawnDummy(FVector(-500.f, 0.f, 0.f), 0.f);      // 10 m
		SpawnDummy(FVector(1000.f, -300.f, 0.f), 0.f);   // 25 m
		SpawnDummy(FVector(1000.f, 150.f, 0.f), 250.f);  // 25 m, strafing
		SpawnDummy(FVector(3500.f, 0.f, 0.f), 0.f);      // 50 m
		SpawnDummy(FVector(500.f, -60.f, 0.f), 0.f);     // behind cover
	}
}
