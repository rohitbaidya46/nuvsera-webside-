#include "UI/RCMHUD.h"
#include "Character/RCMCharacter.h"
#include "Movement/RCMCharacterMovementComponent.h"
#include "Combat/RCMHealthComponent.h"
#include "Weapons/RCMWeapon.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerState.h"
#include "Camera/PlayerCameraManager.h"

void ARCMHUD::DrawTextCentered(const FString& Text, float X, float Y, const FLinearColor& Color, UFont* Font, float Scale)
{
	float W = 0.f, H = 0.f;
	GetTextSize(Text, W, H, Font, Scale);
	DrawText(Text, Color, X - W * 0.5f, Y - H * 0.5f, Font, Scale);
}

void ARCMHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas || !GEngine)
	{
		return;
	}
	ARCMCharacter* Char = Cast<ARCMCharacter>(GetOwningPawn());
	const float Width = Canvas->ClipX;
	const float Height = Canvas->ClipY;
	const float Scale = Height / 1080.f;
	const float CenterX = Width * 0.5f;
	const float CenterY = Height * 0.5f;

	if (!Char)
	{
		DrawTextCentered(TEXT("Respawning..."), CenterX, CenterY, FLinearColor::White, GEngine->GetLargeFont(), Scale * 1.5f);
		return;
	}
	if (Char->IsDead())
	{
		DrawTextCentered(TEXT("ELIMINATED"), CenterX, CenterY - 40.f * Scale, FLinearColor(1.f, 0.3f, 0.2f), GEngine->GetLargeFont(), Scale * 2.f);
		DrawTextCentered(TEXT("Respawning..."), CenterX, CenterY + 10.f * Scale, FLinearColor::White, GEngine->GetMediumFont(), Scale * 1.2f);
		return;
	}

	DrawCrosshair(Char, CenterX, CenterY, Scale);
	DrawHitMarker(Char, CenterX, CenterY, Scale);
	DrawVitals(Char, Width, Height, Scale);
	if (bShowDebugPanel)
	{
		DrawDebugPanel(Char, Scale);
	}
}

void ARCMHUD::DrawCrosshair(ARCMCharacter* Char, float CenterX, float CenterY, float Scale)
{
	const ARCMWeapon* Weapon = Char->GetWeapon();
	const float Fade = 1.f - FMath::Clamp(Char->GetAimAlpha() / 0.6f, 0.f, 1.f);
	if (!Weapon || Fade <= 0.f || Char->IsSprinting())
	{
		return; // aimed down sights: the gun's sights are the crosshair
	}

	// Gap = the spread cone projected onto the screen, so the crosshair shows the real spread.
	const float FOV = PlayerOwner && PlayerOwner->PlayerCameraManager ? PlayerOwner->PlayerCameraManager->GetFOVAngle() : 90.f;
	const float SpreadRad = FMath::DegreesToRadians(Weapon->GetSpreadDegrees());
	float Gap = FMath::Tan(SpreadRad) / FMath::Tan(FMath::DegreesToRadians(FOV * 0.5f)) * CenterX;
	Gap = FMath::Max(Gap, 4.f * Scale);
	const float Length = 10.f * Scale;
	const float Thickness = FMath::Max(1.f, 2.f * Scale);
	const FLinearColor Color(1.f, 1.f, 1.f, 0.9f * Fade);

	DrawLine(CenterX - Gap - Length, CenterY, CenterX - Gap, CenterY, Color, Thickness);
	DrawLine(CenterX + Gap, CenterY, CenterX + Gap + Length, CenterY, Color, Thickness);
	DrawLine(CenterX, CenterY - Gap - Length, CenterX, CenterY - Gap, Color, Thickness);
	DrawLine(CenterX, CenterY + Gap, CenterX, CenterY + Gap + Length, Color, Thickness);
	DrawRect(Color, CenterX - Thickness * 0.5f, CenterY - Thickness * 0.5f, Thickness, Thickness);
}

void ARCMHUD::DrawHitMarker(ARCMCharacter* Char, float CenterX, float CenterY, float Scale)
{
	const float Age = GetWorld()->GetTimeSeconds() - Char->LastHitConfirmTime;
	if (Age < 0.f || Age > 0.6f)
	{
		return;
	}

	if (Age < 0.22f)
	{
		// Hit marker: white body hit, yellow headshot, red elimination.
		const FLinearColor Color = Char->bLastHitKill ? FLinearColor(1.f, 0.15f, 0.1f)
			: (Char->bLastHitHead ? FLinearColor(1.f, 0.85f, 0.2f) : FLinearColor::White);
		const float Inner = (Char->bLastHitKill ? 8.f : 6.f) * Scale;
		const float Outer = (Char->bLastHitKill ? 20.f : 15.f) * Scale;
		const float Thickness = FMath::Max(1.f, 2.5f * Scale);
		DrawLine(CenterX - Outer, CenterY - Outer, CenterX - Inner, CenterY - Inner, Color, Thickness);
		DrawLine(CenterX + Inner, CenterY - Inner, CenterX + Outer, CenterY - Outer, Color, Thickness);
		DrawLine(CenterX - Outer, CenterY + Outer, CenterX - Inner, CenterY + Inner, Color, Thickness);
		DrawLine(CenterX + Inner, CenterY + Inner, CenterX + Outer, CenterY + Outer, Color, Thickness);
	}

	if (Char->bShowDamageNumbers)
	{
		const float Rise = Age * 60.f * Scale;
		const FLinearColor Color = Char->bLastHitHead ? FLinearColor(1.f, 0.85f, 0.2f) : FLinearColor(1.f, 1.f, 1.f, 1.f - Age / 0.6f);
		DrawText(FString::Printf(TEXT("%d"), FMath::RoundToInt(Char->LastHitDamage)), Color,
			CenterX + 26.f * Scale, CenterY - 30.f * Scale - Rise, GEngine->GetMediumFont(), Scale * 1.3f);
	}
}

void ARCMHUD::DrawVitals(ARCMCharacter* Char, float Width, float Height, float Scale)
{
	UFont* Medium = GEngine->GetMediumFont();
	UFont* Large = GEngine->GetLargeFont();

	// Health bar, bottom left
	if (const URCMHealthComponent* Health = Char->GetHealth())
	{
		const float X = 40.f * Scale;
		const float Y = Height - 70.f * Scale;
		const float BarW = 300.f * Scale;
		const float BarH = 14.f * Scale;
		const float Ratio = Health->GetMaxHealth() > 0.f ? Health->GetHealth() / Health->GetMaxHealth() : 0.f;
		DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.5f), X - 3.f * Scale, Y - 3.f * Scale, BarW + 6.f * Scale, BarH + 6.f * Scale);
		DrawRect(Ratio > 0.35f ? FLinearColor(0.92f, 0.92f, 0.9f) : FLinearColor(1.f, 0.25f, 0.2f), X, Y, BarW * Ratio, BarH);
		DrawText(FString::Printf(TEXT("%d"), FMath::CeilToInt(Health->GetHealth())), FLinearColor::White, X, Y - 34.f * Scale, Medium, Scale * 1.4f);
	}

	// Ammo, bottom right
	if (const ARCMWeapon* Weapon = Char->GetWeapon())
	{
		const int32 Mag = Weapon->GetMagAmmo();
		const FLinearColor MagColor = Mag == 0 ? FLinearColor(1.f, 0.25f, 0.2f)
			: (Mag <= Weapon->MagazineSize / 4 ? FLinearColor(1.f, 0.75f, 0.2f) : FLinearColor::White);
		const FString MagText = FString::Printf(TEXT("%d"), Mag);
		const FString ReserveText = FString::Printf(TEXT(" / %d"), Weapon->GetReserveAmmo());
		float MagW = 0.f, MagH = 0.f, ResW = 0.f, ResH = 0.f;
		GetTextSize(MagText, MagW, MagH, Large, Scale * 2.f);
		GetTextSize(ReserveText, ResW, ResH, Medium, Scale * 1.3f);
		const float Right = Width - 40.f * Scale;
		const float Bottom = Height - 40.f * Scale;
		DrawText(ReserveText, FLinearColor(0.8f, 0.8f, 0.8f), Right - ResW, Bottom - ResH, Medium, Scale * 1.3f);
		DrawText(MagText, MagColor, Right - ResW - MagW, Bottom - MagH, Large, Scale * 2.f);
		DrawText(Weapon->DisplayName.ToString(), FLinearColor(0.85f, 0.85f, 0.85f), Right - ResW - MagW, Bottom - MagH - 28.f * Scale, Medium, Scale * 1.1f);

		if (Weapon->IsReloading())
		{
			DrawTextCentered(TEXT("RELOADING"), Width * 0.5f, Height * 0.62f, FLinearColor(1.f, 0.85f, 0.3f), Medium, Scale * 1.3f);
		}
		else if (Mag == 0)
		{
			DrawTextCentered(Weapon->GetReserveAmmo() > 0 ? TEXT("RELOAD [R]") : TEXT("NO AMMO"), Width * 0.5f, Height * 0.62f, FLinearColor(1.f, 0.3f, 0.2f), Medium, Scale * 1.3f);
		}
	}
}

void ARCMHUD::DrawDebugPanel(ARCMCharacter* Char, float Scale)
{
	const URCMCharacterMovementComponent* Move = Char->GetRCMMovement();
	if (!Move)
	{
		return;
	}

	FString State = TEXT("Walk");
	if (Char->IsMantling()) { State = TEXT("MANTLE"); }
	else if (Char->IsSliding()) { State = TEXT("SLIDE"); }
	else if (Char->IsSprinting()) { State = TEXT("SPRINT"); }
	else if (Char->bIsCrouched) { State = TEXT("Crouch"); }
	else if (Move->IsFalling()) { State = TEXT("Air"); }
	if (Char->IsAiming()) { State += TEXT(" + ADS"); }

	const FString Role = Char->HasAuthority() ? (GetNetMode() == NM_Standalone ? TEXT("Standalone") : TEXT("Listen server")) : TEXT("Client");
	const float Ping = PlayerOwner && PlayerOwner->PlayerState ? PlayerOwner->PlayerState->GetPingInMilliseconds() : 0.f;
	const ARCMWeapon* Weapon = Char->GetWeapon();

	const TArray<FString> Lines = {
		FString::Printf(TEXT("RCM prototype  |  %s  |  ping %.0f ms"), *Role, Ping),
		FString::Printf(TEXT("Move: %s   speed %.0f cm/s"), *State, Char->GetVelocity().Size2D()),
		FString::Printf(TEXT("Spread %.2f deg   ADS %.0f%%"), Weapon ? Weapon->GetSpreadDegrees() : 0.f, Char->GetAimAlpha() * 100.f),
		TEXT("Console: RCMSens, RCMFov, RCMToggleSprint, RCMToggleCrouch, RCMDebug, rcm.Tracers 0/1"),
	};
	float Y = 20.f * Scale;
	for (const FString& Line : Lines)
	{
		DrawText(Line, FLinearColor(0.75f, 1.f, 0.75f), 20.f * Scale, Y, GEngine->GetSmallFont(), Scale * 1.1f);
		Y += 18.f * Scale;
	}
}
