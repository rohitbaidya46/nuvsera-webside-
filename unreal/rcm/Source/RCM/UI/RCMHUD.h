#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "RCMHUD.generated.h"

/**
 * Prototype HUD drawn on the canvas (no UMG assets needed): dynamic crosshair, hit markers,
 * damage numbers, health, ammo and a debug panel. The real HUD (UMG / Common UI, minimap,
 * compass, kill feed, accessibility options) replaces this in the UI phase.
 */
UCLASS()
class RCM_API ARCMHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

	UPROPERTY(EditAnywhere, Category = "RCM") bool bShowDebugPanel = true;

protected:
	void DrawCrosshair(class ARCMCharacter* Char, float CenterX, float CenterY, float Scale);
	void DrawHitMarker(class ARCMCharacter* Char, float CenterX, float CenterY, float Scale);
	void DrawVitals(class ARCMCharacter* Char, float Width, float Height, float Scale);
	void DrawDebugPanel(class ARCMCharacter* Char, float Scale);
	void DrawTextCentered(const FString& Text, float X, float Y, const FLinearColor& Color, UFont* Font, float Scale);
};
