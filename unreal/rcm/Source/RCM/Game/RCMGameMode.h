#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RCMGameMode.generated.h"

class ARCMTestRange;

/**
 * Prototype game mode: spawns players (on the test range unless turned off) and respawns them
 * after RespawnDelay seconds. Team Deathmatch rules (teams, score, timer) come in Phase 2.
 */
UCLASS(Config = Game)
class RCM_API ARCMGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARCMGameMode();

	virtual void StartPlay() override;
	virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;

	/** Server: a player's health reached 0. */
	void OnPlayerDied(AController* Victim, AController* Killer);

	/** Build the cube test range and spawn players on it. Turn off for real maps. */
	UPROPERTY(Config, EditDefaultsOnly, Category = "RCM") bool bAutoBuildTestRange = true;
	UPROPERTY(Config, EditDefaultsOnly, Category = "RCM") float RespawnDelay = 3.f;

protected:
	void EnsureTestRange();
	void Respawn(TWeakObjectPtr<AController> Controller);

	UPROPERTY() TObjectPtr<ARCMTestRange> TestRange;
};
