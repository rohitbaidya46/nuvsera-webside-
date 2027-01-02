#include "Input/RCMInputSet.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "InputCoreTypes.h"

namespace
{
	UInputAction* MakeAction(UObject* Outer, const TCHAR* Name, EInputActionValueType Type)
	{
		UInputAction* Action = NewObject<UInputAction>(Outer, FName(Name));
		Action->ValueType = Type;
		return Action;
	}

	/** Maps a key onto a 2D move action. Swizzle moves the key's value from X to Y. */
	void MapMoveKey(UInputMappingContext* Ctx, UInputAction* Move, const FKey& Key, bool bSwizzle, bool bNegate)
	{
		FEnhancedActionKeyMapping& Mapping = Ctx->MapKey(Move, Key);
		if (bSwizzle)
		{
			UInputModifierSwizzleAxis* Swizzle = NewObject<UInputModifierSwizzleAxis>(Ctx);
			Swizzle->Order = EInputAxisSwizzle::YXZ;
			Mapping.Modifiers.Add(Swizzle);
		}
		if (bNegate)
		{
			Mapping.Modifiers.Add(NewObject<UInputModifierNegate>(Ctx));
		}
	}

	void MapStick(UInputMappingContext* Ctx, UInputAction* Action, const FKey& Key)
	{
		FEnhancedActionKeyMapping& Mapping = Ctx->MapKey(Action, Key);
		UInputModifierDeadZone* DeadZone = NewObject<UInputModifierDeadZone>(Ctx);
		DeadZone->LowerThreshold = 0.12f;
		DeadZone->UpperThreshold = 1.0f;
		DeadZone->Type = EDeadZoneType::Radial;
		Mapping.Modifiers.Add(DeadZone);
	}
}

URCMInputSet* URCMInputSet::CreateDefault(UObject* Outer)
{
	URCMInputSet* Set = NewObject<URCMInputSet>(Outer);

	Set->Move      = MakeAction(Set, TEXT("IA_Move"), EInputActionValueType::Axis2D);
	Set->Look      = MakeAction(Set, TEXT("IA_Look"), EInputActionValueType::Axis2D);
	Set->LookStick = MakeAction(Set, TEXT("IA_LookStick"), EInputActionValueType::Axis2D);
	Set->Jump      = MakeAction(Set, TEXT("IA_Jump"), EInputActionValueType::Boolean);
	Set->Crouch    = MakeAction(Set, TEXT("IA_Crouch"), EInputActionValueType::Boolean);
	Set->Sprint    = MakeAction(Set, TEXT("IA_Sprint"), EInputActionValueType::Boolean);
	Set->Fire      = MakeAction(Set, TEXT("IA_Fire"), EInputActionValueType::Boolean);
	Set->Aim       = MakeAction(Set, TEXT("IA_Aim"), EInputActionValueType::Boolean);
	Set->Reload    = MakeAction(Set, TEXT("IA_Reload"), EInputActionValueType::Boolean);

	UInputMappingContext* Ctx = NewObject<UInputMappingContext>(Set, TEXT("IMC_RCM_Default"));
	Set->MappingContext = Ctx;

	// Keyboard and mouse
	MapMoveKey(Ctx, Set->Move, EKeys::W, true, false);
	MapMoveKey(Ctx, Set->Move, EKeys::S, true, true);
	MapMoveKey(Ctx, Set->Move, EKeys::D, false, false);
	MapMoveKey(Ctx, Set->Move, EKeys::A, false, true);
	Ctx->MapKey(Set->Look, EKeys::Mouse2D);
	Ctx->MapKey(Set->Jump, EKeys::SpaceBar);
	Ctx->MapKey(Set->Crouch, EKeys::C);
	Ctx->MapKey(Set->Crouch, EKeys::LeftControl);
	Ctx->MapKey(Set->Sprint, EKeys::LeftShift);
	Ctx->MapKey(Set->Fire, EKeys::LeftMouseButton);
	Ctx->MapKey(Set->Aim, EKeys::RightMouseButton);
	Ctx->MapKey(Set->Reload, EKeys::R);

	// Gamepad (Xbox / PlayStation layout)
	MapStick(Ctx, Set->Move, EKeys::Gamepad_Left2D);
	MapStick(Ctx, Set->LookStick, EKeys::Gamepad_Right2D);
	Ctx->MapKey(Set->Jump, EKeys::Gamepad_FaceButton_Bottom);
	Ctx->MapKey(Set->Crouch, EKeys::Gamepad_FaceButton_Right);
	Ctx->MapKey(Set->Sprint, EKeys::Gamepad_LeftThumbstick);
	Ctx->MapKey(Set->Fire, EKeys::Gamepad_RightTrigger);
	Ctx->MapKey(Set->Aim, EKeys::Gamepad_LeftTrigger);
	Ctx->MapKey(Set->Reload, EKeys::Gamepad_FaceButton_Left);

	return Set;
}
