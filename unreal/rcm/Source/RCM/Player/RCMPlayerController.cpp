#include "Player/RCMPlayerController.h"
#include "RCM.h"
#include "Character/RCMCharacter.h"
#include "UI/RCMHUD.h"

void ARCMPlayerController::BeginPlay()
{
	Super::BeginPlay();
	if (IsLocalController())
	{
		SetInputMode(FInputModeGameOnly());
		bShowMouseCursor = false;
	}
}

namespace
{
	/** Applies a change to the class defaults (future respawns) and to the current pawn. */
	template <typename FuncType>
	void ApplySetting(APawn* Pawn, FuncType&& Change)
	{
		Change(GetMutableDefault<ARCMCharacter>());
		if (ARCMCharacter* Char = Cast<ARCMCharacter>(Pawn))
		{
			Change(Char);
		}
	}
}

void ARCMPlayerController::SaveSettings()
{
	GetMutableDefault<ARCMCharacter>()->SaveConfig();
}

void ARCMPlayerController::RCMSens(float Value)
{
	const float Clamped = FMath::Clamp(Value, 0.001f, 1.f);
	ApplySetting(GetPawn(), [Clamped](ARCMCharacter* C) { C->MouseSensitivity = Clamped; });
	SaveSettings();
	ClientMessage(FString::Printf(TEXT("Mouse sensitivity %.3f"), Clamped));
}

void ARCMPlayerController::RCMFov(float Value)
{
	const float Clamped = FMath::Clamp(Value, 70.f, 120.f);
	ApplySetting(GetPawn(), [Clamped](ARCMCharacter* C) { C->DefaultFOV = Clamped; });
	SaveSettings();
	ClientMessage(FString::Printf(TEXT("Field of view %.0f"), Clamped));
}

void ARCMPlayerController::RCMToggleSprint()
{
	const bool bNew = !GetDefault<ARCMCharacter>()->bToggleSprint;
	ApplySetting(GetPawn(), [bNew](ARCMCharacter* C) { C->bToggleSprint = bNew; });
	SaveSettings();
	ClientMessage(bNew ? TEXT("Sprint: toggle") : TEXT("Sprint: hold"));
}

void ARCMPlayerController::RCMToggleCrouch()
{
	const bool bNew = !GetDefault<ARCMCharacter>()->bToggleCrouch;
	ApplySetting(GetPawn(), [bNew](ARCMCharacter* C) { C->bToggleCrouch = bNew; });
	SaveSettings();
	ClientMessage(bNew ? TEXT("Crouch: toggle") : TEXT("Crouch: hold"));
}

void ARCMPlayerController::RCMToggleAim()
{
	const bool bNew = !GetDefault<ARCMCharacter>()->bToggleAim;
	ApplySetting(GetPawn(), [bNew](ARCMCharacter* C) { C->bToggleAim = bNew; });
	SaveSettings();
	ClientMessage(bNew ? TEXT("Aim: toggle") : TEXT("Aim: hold"));
}

void ARCMPlayerController::RCMInvertY()
{
	const bool bNew = !GetDefault<ARCMCharacter>()->bInvertY;
	ApplySetting(GetPawn(), [bNew](ARCMCharacter* C) { C->bInvertY = bNew; });
	SaveSettings();
	ClientMessage(bNew ? TEXT("Look: inverted") : TEXT("Look: normal"));
}

void ARCMPlayerController::RCMDamageNumbers()
{
	const bool bNew = !GetDefault<ARCMCharacter>()->bShowDamageNumbers;
	ApplySetting(GetPawn(), [bNew](ARCMCharacter* C) { C->bShowDamageNumbers = bNew; });
	SaveSettings();
	ClientMessage(bNew ? TEXT("Damage numbers on") : TEXT("Damage numbers off"));
}

void ARCMPlayerController::RCMDebug()
{
	if (ARCMHUD* RCMHud = GetHUD<ARCMHUD>())
	{
		RCMHud->bShowDebugPanel = !RCMHud->bShowDebugPanel;
	}
}
