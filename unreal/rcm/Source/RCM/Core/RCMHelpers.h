#pragma once

#include "CoreMinimal.h"
#include "RCM.h"
#include "Components/PrimitiveComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

/** Small shared helpers for stand-in visuals and hitboxes. Header-only. */
namespace RCMHelpers
{
	/** Component tag that marks a head hitbox (headshot multiplier). */
	inline FName HeadTag()
	{
		static const FName Name(TEXT("Head"));
		return Name;
	}

	/**
	 * Tints a mesh that uses the engine's BasicShapeMaterial (it has a "Color" parameter).
	 * If a material has no such parameter nothing changes, which is harmless.
	 */
	inline void Tint(UPrimitiveComponent* Comp, const FLinearColor& Color)
	{
		if (!Comp)
		{
			return;
		}
		if (UMaterialInstanceDynamic* MID = Comp->CreateDynamicMaterialInstance(0))
		{
			MID->SetVectorParameterValue(TEXT("Color"), Color);
		}
	}

	/** A hitbox: only bullets (the Weapon channel) hit it. It never blocks movement. */
	inline void ConfigureHitbox(UPrimitiveComponent* Comp)
	{
		Comp->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
		Comp->SetCollisionObjectType(ECC_WorldDynamic);
		Comp->SetCollisionResponseToAllChannels(ECR_Ignore);
		Comp->SetCollisionResponseToChannel(ECC_RCMWeapon, ECR_Block);
		Comp->SetGenerateOverlapEvents(false);
		Comp->SetCanEverAffectNavigation(false);
	}

	/** Visual-only part: no collision at all. */
	inline void ConfigureCosmetic(UPrimitiveComponent* Comp)
	{
		Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Comp->SetGenerateOverlapEvents(false);
		Comp->SetCanEverAffectNavigation(false);
	}
}
