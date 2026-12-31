#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "RCMInputSet.generated.h"

class UInputAction;
class UInputMappingContext;

/**
 * All input actions of the RCM character plus the mapping context that binds keys to them.
 *
 * You can make one as a Data Asset in the editor (right-click > Miscellaneous > Data Asset >
 * RCMInputSet) and assign it on the character. If none is assigned, CreateDefault() builds
 * the standard keyboard, mouse and gamepad layout in code, so the prototype runs with no assets.
 * Player key rebinding (Enhanced Input user settings) comes with the settings menu.
 */
UCLASS(BlueprintType)
class RCM_API URCMInputSet : public UDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	TObjectPtr<UInputMappingContext> MappingContext;

	/** Axis2D: X = right, Y = forward. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	TObjectPtr<UInputAction> Move;

	/** Axis2D mouse delta (raw counts). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	TObjectPtr<UInputAction> Look;

	/** Axis2D right stick (-1..1), turned into a turn rate. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	TObjectPtr<UInputAction> LookStick;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Jump;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Crouch;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Sprint;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Fire;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Aim;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input") TObjectPtr<UInputAction> Reload;

	/** Builds the default layout (see the README for the key list). */
	static URCMInputSet* CreateDefault(UObject* Outer);
};
