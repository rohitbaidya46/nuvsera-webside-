#include "Combat/RCMHealthComponent.h"
#include "Net/UnrealNetwork.h"
#include "Engine/World.h"

URCMHealthComponent::URCMHealthComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.bStartWithTickEnabled = false; // the server turns it on in BeginPlay
	SetIsReplicatedByDefault(true);
}

void URCMHealthComponent::BeginPlay()
{
	Super::BeginPlay();
	if (GetOwner() && GetOwner()->HasAuthority())
	{
		Health = MaxHealth;
		SetComponentTickEnabled(bRegenerates);
	}
}

void URCMHealthComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(URCMHealthComponent, Health);
}

void URCMHealthComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	// Server: regenerate after RegenDelay seconds without damage.
	if (Health > 0.f && Health < MaxHealth && GetWorld()->GetTimeSeconds() - LastDamageTime >= RegenDelay)
	{
		Health = FMath::Min(MaxHealth, Health + RegenPerSecond * DeltaTime);
		OnHealthChanged.Broadcast(Health, MaxHealth);
	}
}

float URCMHealthComponent::ApplyDamage(float Amount, AController* InstigatorController, AActor* DamageCauser, bool bHeadshot, bool& bOutKilled)
{
	bOutKilled = false;
	if (!GetOwner() || !GetOwner()->HasAuthority() || Amount <= 0.f || Health <= 0.f)
	{
		return 0.f;
	}

	const float Dealt = FMath::Min(Amount, Health);
	Health -= Dealt;
	LastDamageTime = GetWorld()->GetTimeSeconds();
	OnHealthChanged.Broadcast(Health, MaxHealth);

	if (Health <= 0.f)
	{
		Health = 0.f;
		bOutKilled = true;
		OnDied.Broadcast(InstigatorController, DamageCauser);
	}
	return Dealt;
}

void URCMHealthComponent::ResetHealth()
{
	if (!GetOwner() || !GetOwner()->HasAuthority())
	{
		return;
	}
	Health = MaxHealth;
	LastDamageTime = -100.f;
	OnHealthChanged.Broadcast(Health, MaxHealth);
}

void URCMHealthComponent::OnRep_Health()
{
	OnHealthChanged.Broadcast(Health, MaxHealth);
}
