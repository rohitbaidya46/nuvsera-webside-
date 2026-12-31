#include "Game/RCMGameMode.h"
#include "RCM.h"
#include "Character/RCMCharacter.h"
#include "Player/RCMPlayerController.h"
#include "UI/RCMHUD.h"
#include "World/RCMTestRange.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerState.h"
#include "TimerManager.h"

ARCMGameMode::ARCMGameMode()
{
	DefaultPawnClass = ARCMCharacter::StaticClass();
	PlayerControllerClass = ARCMPlayerController::StaticClass();
	HUDClass = ARCMHUD::StaticClass();
}

void ARCMGameMode::StartPlay()
{
	if (bAutoBuildTestRange)
	{
		EnsureTestRange();
	}
	Super::StartPlay();
}

void ARCMGameMode::EnsureTestRange()
{
	if (TestRange)
	{
		return;
	}
	for (TActorIterator<ARCMTestRange> It(GetWorld()); It; ++It)
	{
		TestRange = *It;
		return;
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	// Floor top ends up at Z = 1 (see ARCMTestRange::FloorOffset); the player spawns facing +X.
	TestRange = GetWorld()->SpawnActor<ARCMTestRange>(ARCMTestRange::StaticClass(), FVector(-1500.f, 0.f, 93.f), FRotator::ZeroRotator, Params);
}

AActor* ARCMGameMode::ChoosePlayerStart_Implementation(AController* Player)
{
	if (bAutoBuildTestRange)
	{
		EnsureTestRange();
		if (TestRange)
		{
			return TestRange;
		}
	}
	return Super::ChoosePlayerStart_Implementation(Player);
}

void ARCMGameMode::OnPlayerDied(AController* Victim, AController* Killer)
{
	if (!Victim)
	{
		return;
	}
	const FString VictimName = Victim->PlayerState ? Victim->PlayerState->GetPlayerName() : Victim->GetName();
	const FString KillerName = Killer && Killer->PlayerState ? Killer->PlayerState->GetPlayerName() : TEXT("the world");
	UE_LOG(LogRCM, Log, TEXT("%s was eliminated by %s"), *VictimName, *KillerName);

	FTimerHandle Handle;
	FTimerDelegate Delegate = FTimerDelegate::CreateUObject(this, &ARCMGameMode::Respawn, TWeakObjectPtr<AController>(Victim));
	GetWorldTimerManager().SetTimer(Handle, Delegate, RespawnDelay, false);
}

void ARCMGameMode::Respawn(TWeakObjectPtr<AController> Controller)
{
	AController* C = Controller.Get();
	if (!C)
	{
		return;
	}
	// RestartPlayer only spawns a new pawn when the controller has none, so let go of the body.
	if (APawn* OldPawn = C->GetPawn())
	{
		C->UnPossess();
		OldPawn->SetLifeSpan(2.f);
	}
	RestartPlayer(C);
}
