#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "RCMPlayerController.generated.h"

/**
 * Player controller. For now it holds console commands for settings (the settings menu comes
 * with the UI phase). Open the console with ` (backquote) and type, for example: RCMSens 0.05
 * Changes are saved to the player's Game.ini.
 */
UCLASS()
class RCM_API ARCMPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	virtual void BeginPlay() override;

	/** Mouse sensitivity in degrees per count (default 0.045). */
	UFUNCTION(Exec) void RCMSens(float Value);
	/** Hip field of view, 70-120 (default 90). */
	UFUNCTION(Exec) void RCMFov(float Value);
	UFUNCTION(Exec) void RCMToggleSprint();
	UFUNCTION(Exec) void RCMToggleCrouch();
	UFUNCTION(Exec) void RCMToggleAim();
	UFUNCTION(Exec) void RCMInvertY();
	UFUNCTION(Exec) void RCMDamageNumbers();
	/** Shows or hides the movement and network debug panel. */
	UFUNCTION(Exec) void RCMDebug();

protected:
	void SaveSettings();
};
