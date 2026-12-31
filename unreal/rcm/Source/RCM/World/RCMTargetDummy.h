#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Engine/NetSerialization.h"
#include "RCMTargetDummy.generated.h"

class UCapsuleComponent;
class USphereComponent;
class UStaticMeshComponent;
class UTextRenderComponent;
class URCMHealthComponent;

/**
 * Practice target with the same hitboxes and health as a player. It drops when killed and
 * stands up again after a short time. It can strafe left and right to practise tracking.
 * Strafing is computed from the server clock on every machine, so it needs no movement replication.
 */
UCLASS()
class RCM_API ARCMTargetDummy : public AActor
{
	GENERATED_BODY()

public:
	ARCMTargetDummy();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/** Strafe distance either side (cm). 0 = stands still. */
	UPROPERTY(EditAnywhere, Replicated, BlueprintReadWrite, Category = "RCM|Dummy") float StrafeDistance = 0.f;
	/** Strafe speed at the centre (cm/s). */
	UPROPERTY(EditAnywhere, Replicated, BlueprintReadWrite, Category = "RCM|Dummy") float StrafeSpeed = 300.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "RCM|Dummy") float ResetTime = 2.f;

protected:
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UCapsuleComponent> Capsule;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<USphereComponent> HeadHitbox;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UCapsuleComponent> BodyHitbox;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UStaticMeshComponent> BodyMesh;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UStaticMeshComponent> HeadMesh;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<UTextRenderComponent> Label;
	UPROPERTY(VisibleAnywhere, Category = "RCM") TObjectPtr<URCMHealthComponent> Health;

	/** Home position, replicated so strafing dummies agree on every machine. */
	UPROPERTY(Replicated) FVector_NetQuantize Home;
	UPROPERTY(ReplicatedUsing = OnRep_Down) bool bDown = false;

	UFUNCTION() void OnRep_Down();
	UFUNCTION() void HandleDied(AController* Killer, AActor* DamageCauser);
	UFUNCTION() void HandleHealthChanged(float NewHealth, float MaxHealth);
	void StandUp();

	FTimerHandle ResetTimer;
};
