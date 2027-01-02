#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RCMTestRange.generated.h"

class UStaticMesh;
class UStaticMeshComponent;
class UPrimitiveComponent;

/**
 * Builds a test range from engine cubes at runtime, so the prototype needs no level art:
 *  - a target lane with dummies at 10, 25 and 50 m (one strafes) and a back wall
 *  - a row of ledges at 40 (a step), 70, 100, 140, 180 and 230 cm (too tall) for mantling
 *  - a slide lane with a 12 degree ramp and a platform
 *  - cover boxes
 *
 * The actor's own location is the player spawn point (the game mode returns it as the start
 * spot). It replicates so every client builds the same geometry; only the server spawns dummies.
 * Turn it off with bAutoBuildTestRange=False in the game mode once you have real maps.
 */
UCLASS()
class RCM_API ARCMTestRange : public AActor
{
	GENERATED_BODY()

public:
	ARCMTestRange();

	virtual void BeginPlay() override;

	/** Where the range floor's origin is, relative to this actor (the spawn point). */
	static FVector FloorOffset() { return FVector(1500.f, 0.f, -92.f); }

protected:
	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TArray<TObjectPtr<UPrimitiveComponent>> Built;

	/** Adds a box. Center and size in cm, relative to the floor origin (floor top is Z = 0). */
	UStaticMeshComponent* AddBox(const FVector& Center, const FVector& Size, const FLinearColor& Color, const FRotator& Rotation = FRotator::ZeroRotator);
	void AddLabel(const FVector& Location, const FString& Text, float Size = 40.f);
	void SpawnDummy(const FVector& FloorLocation, float StrafeDistance);
};
