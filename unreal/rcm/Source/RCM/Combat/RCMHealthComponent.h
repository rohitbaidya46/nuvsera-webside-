#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "RCMHealthComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FRCMDiedSignature, AController*, Killer, AActor*, DamageCauser);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FRCMHealthChangedSignature, float, NewHealth, float, MaxHealth);

/**
 * Server-authoritative health. Only the server changes it; clients get it by replication.
 * Health comes back after a short time without damage (classic multiplayer rules).
 * Armor plates come in a later phase (battle royale).
 */
UCLASS(ClassGroup = (RCM), meta = (BlueprintSpawnableComponent))
class RCM_API URCMHealthComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	URCMHealthComponent();

	virtual void BeginPlay() override;
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/**
	 * Server only. Returns the damage actually dealt (0 if already dead or called on a client).
	 * bOutKilled is true when this hit brought health to 0.
	 */
	float ApplyDamage(float Amount, AController* InstigatorController, AActor* DamageCauser, bool bHeadshot, bool& bOutKilled);

	/** Server only: back to full health (respawn, dummy reset). */
	void ResetHealth();

	UFUNCTION(BlueprintPure, Category = "RCM|Health") float GetHealth() const { return Health; }
	UFUNCTION(BlueprintPure, Category = "RCM|Health") float GetMaxHealth() const { return MaxHealth; }
	UFUNCTION(BlueprintPure, Category = "RCM|Health") bool IsDead() const { return Health <= 0.f; }

	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Health") float MaxHealth = 100.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Health") bool bRegenerates = true;
	/** Seconds without damage before health comes back. */
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Health") float RegenDelay = 4.f;
	UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "RCM|Health") float RegenPerSecond = 50.f;

	/** Fires on the server when health reaches 0. */
	UPROPERTY(BlueprintAssignable, Category = "RCM|Health") FRCMDiedSignature OnDied;
	/** Fires on the server and on clients whenever health changes. */
	UPROPERTY(BlueprintAssignable, Category = "RCM|Health") FRCMHealthChangedSignature OnHealthChanged;

protected:
	UPROPERTY(ReplicatedUsing = OnRep_Health)
	float Health = 100.f;

	UFUNCTION()
	void OnRep_Health();

	float LastDamageTime = -100.f;
};
