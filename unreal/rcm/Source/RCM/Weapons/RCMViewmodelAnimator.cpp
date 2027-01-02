#include "Weapons/RCMViewmodelAnimator.h"
#include "Weapons/RCMWeaponMath.h"

using RCMWeaponMath::Window;

namespace
{
	// Reload timeline, as fractions of the reload time.
	constexpr float TiltIn = 0.15f;
	constexpr float MagOutTime = 0.30f;
	constexpr float MagInTime = 0.62f;
	constexpr float BoltBackTime = 0.82f;
	constexpr float BoltForwardTime = 0.87f;

	FVector LerpKeys(float T, const TArray<TPair<float, FVector>>& Keys)
	{
		if (Keys.Num() == 0)
		{
			return FVector::ZeroVector;
		}
		if (T <= Keys[0].Key)
		{
			return Keys[0].Value;
		}
		for (int32 i = 1; i < Keys.Num(); ++i)
		{
			if (T <= Keys[i].Key)
			{
				const float A = Window(T, Keys[i - 1].Key, Keys[i].Key);
				return FMath::Lerp(Keys[i - 1].Value, Keys[i].Value, A);
			}
		}
		return Keys.Last().Value;
	}
}

void FRCMViewmodelAnimator::Reset()
{
	Sway = FRotator::ZeroRotator;
	KickBack = KickPitch = KickRoll = 0.f;
	BobTime = LandDip = AirOffset = SlideBlend = MantleBlend = 0.f;
}

void FRCMViewmodelAnimator::AddShotKick(float Aim)
{
	KickBack = FMath::Min(KickBack + 1.6f, 4.f);
	KickPitch = FMath::Min(KickPitch + FMath::Lerp(1.2f, 0.5f, Aim), 4.f);
	KickRoll = FMath::Clamp(KickRoll + FMath::FRandRange(-0.8f, 0.8f), -2.f, 2.f);
}

void FRCMViewmodelAnimator::AddLanding(float Impact)
{
	LandDip = FMath::Min(LandDip + 3.5f * FMath::Clamp(Impact, 0.f, 1.f), 5.f);
}

float FRCMViewmodelAnimator::CueTime(ERCMReloadCue Cue, bool bEmpty)
{
	switch (Cue)
	{
	case ERCMReloadCue::MagOut: return MagOutTime;
	case ERCMReloadCue::MagIn: return MagInTime;
	case ERCMReloadCue::BoltBack: return bEmpty ? BoltBackTime : -1.f;
	case ERCMReloadCue::BoltForward: return bEmpty ? BoltForwardTime : -1.f;
	default: return -1.f;
	}
}

void FRCMViewmodelAnimator::EvaluateReload(float T, bool bEmpty, const FVector& Grip, const FVector& MagRestPos, const FVector& Handle,
	FVector& OutGunOffset, FRotator& OutGunRotation, FVector& OutHand, FVector& OutMag, bool& bOutMagVisible, float& OutHandleBack)
{
	T = FMath::Clamp(T, 0.f, 1.f);
	const float TiltOutStart = bEmpty ? 0.90f : 0.85f;

	// Tilt the gun to show the magazine well, and tilt back at the end.
	const float Tilt = Window(T, 0.f, TiltIn) * (1.f - Window(T, TiltOutStart, 1.f));
	// Small bump when the new magazine seats.
	const float Bump = Window(T, MagInTime - 0.02f, MagInTime + 0.01f) * (1.f - Window(T, MagInTime + 0.01f, MagInTime + 0.08f));
	OutGunOffset = FVector(0.f, -2.f, -3.f) * Tilt + FVector(0.f, 0.f, 1.2f) * Bump;
	OutGunRotation = FRotator(-6.f * Tilt + 3.f * Bump, -8.f * Tilt, 28.f * Tilt);

	// Left hand: grip -> under the magazine -> down out of view -> back up with a new magazine
	// -> (empty: charging handle, pull) -> grip.
	const FVector UnderMag = MagRestPos + FVector(0.f, 0.f, -6.f);
	const FVector OutOfView = FVector(0.f, -6.f, -40.f);
	TArray<TPair<float, FVector>> HandKeys = {
		{ TiltIn, Grip },
		{ 0.28f, UnderMag },
		{ 0.42f, OutOfView },
		{ 0.52f, OutOfView },
		{ MagInTime, UnderMag },
	};
	if (bEmpty)
	{
		HandKeys.Add({ 0.75f, Handle });
		HandKeys.Add({ BoltBackTime - 0.02f, Handle });
		HandKeys.Add({ BoltBackTime, Handle + FVector(-6.f, 0.f, 0.f) });
		HandKeys.Add({ BoltForwardTime, Handle + FVector(-6.f, 0.f, 0.f) });
		HandKeys.Add({ 0.95f, Grip });
	}
	else
	{
		HandKeys.Add({ 0.78f, Grip });
	}
	OutHand = LerpKeys(T, HandKeys);

	// Magazine: drops at MagOut, hidden, then rides up in the hand and seats at MagIn.
	if (T < MagOutTime)
	{
		OutMag = MagRestPos;
		bOutMagVisible = true;
	}
	else if (T < 0.40f)
	{
		OutMag = MagRestPos + FVector(0.f, 0.f, -30.f) * Window(T, MagOutTime, 0.40f);
		bOutMagVisible = true;
	}
	else if (T < 0.50f)
	{
		OutMag = MagRestPos;
		bOutMagVisible = false;
	}
	else if (T < MagInTime)
	{
		OutMag = OutHand + FVector(0.f, 0.f, 6.f);
		bOutMagVisible = true;
	}
	else
	{
		OutMag = MagRestPos;
		bOutMagVisible = true;
	}

	// Charging handle: pulled back during the bolt, snaps forward.
	OutHandleBack = 0.f;
	if (bEmpty && T >= BoltBackTime - 0.02f && T < BoltForwardTime)
	{
		OutHandleBack = 6.f * Window(T, BoltBackTime - 0.02f, BoltBackTime);
	}
}

FRCMViewmodelPose FRCMViewmodelAnimator::Update(const FRCMViewmodelInput& In)
{
	const float Dt = In.DeltaSeconds;
	FRCMViewmodelPose Pose;

	// Reload and inspect weight
	FVector ReloadOffset = FVector::ZeroVector;
	FRotator ReloadRotation = FRotator::ZeroRotator;
	Pose.LeftHandLocation = LeftHandGrip;
	Pose.MagLocation = MagRest;
	float ReloadWeight = 0.f;
	if (In.ReloadAlpha >= 0.f)
	{
		EvaluateReload(In.ReloadAlpha, In.bEmptyReload, LeftHandGrip, MagRest, ChargingHandle,
			ReloadOffset, ReloadRotation, Pose.LeftHandLocation, Pose.MagLocation, Pose.bMagVisible, Pose.ChargingHandleBack);
		ReloadWeight = Window(In.ReloadAlpha, 0.f, TiltIn) * (1.f - Window(In.ReloadAlpha, 0.85f, 1.f));
	}

	// Aim is reduced while the gun is tilted for a reload.
	const float Aim = In.AimAlpha * (1.f - 0.6f * ReloadWeight);
	FVector Location = FMath::Lerp(HipOffset, AdsOffset, Aim);
	FRotator Rotation = FRotator::ZeroRotator;

	// Sprint
	Location += SprintOffset * In.SprintAlpha;
	Rotation += SprintRotation * In.SprintAlpha;

	// Walk bob
	BobTime += Dt * (7.f + 5.f * In.SprintAlpha) * In.Speed01;
	const float BobScale = In.Speed01 * (1.f - 0.85f * Aim) * (1.f + In.SprintAlpha) * (In.bOnGround ? 1.f : 0.f);
	Location.Y += FMath::Sin(BobTime) * 0.5f * BobScale;
	Location.Z += FMath::Abs(FMath::Cos(BobTime)) * -0.6f * BobScale;

	// Look sway (lags behind the camera) and idle breathing (figure of eight)
	const float SwayScale = FMath::Lerp(1.f, 0.25f, Aim);
	Sway.Yaw = FMath::Clamp(Sway.Yaw - In.LookYaw * 0.6f * SwayScale, -4.f, 4.f);
	Sway.Pitch = FMath::Clamp(Sway.Pitch - In.LookPitch * 0.6f * SwayScale, -4.f, 4.f);
	Sway = FMath::RInterpTo(Sway, FRotator::ZeroRotator, Dt, 8.f);
	const float Breath = FMath::Lerp(0.35f, 0.06f, Aim);
	Rotation += Sway + FRotator(FMath::Sin(In.Time * 2.2f) * Breath * 0.6f, FMath::Sin(In.Time * 1.1f) * Breath, 0.f);

	// Firing kick
	KickBack = FMath::FInterpTo(KickBack, 0.f, Dt, 18.f);
	KickPitch = FMath::FInterpTo(KickPitch, 0.f, Dt, 16.f);
	KickRoll = FMath::FInterpTo(KickRoll, 0.f, Dt, 14.f);
	Location.X -= KickBack * FMath::Lerp(1.f, 0.5f, Aim);
	Rotation.Pitch += KickPitch;
	Rotation.Roll += KickRoll * (1.f - 0.7f * Aim);

	// Jumping lifts the gun a little, falling lowers it; landing dips it.
	const float AirTarget = In.bOnGround ? 0.f : FMath::Clamp(-In.VerticalSpeed * 0.003f, -2.5f, 2.5f);
	AirOffset = FMath::FInterpTo(AirOffset, AirTarget, Dt, 10.f);
	LandDip = FMath::FInterpTo(LandDip, 0.f, Dt, 7.f);
	Location.Z += (AirOffset - LandDip) * (1.f - 0.6f * Aim);
	Rotation.Pitch -= LandDip * 0.8f * (1.f - 0.6f * Aim);

	// Slide: cant the gun. Mantle: lower it out of the way.
	SlideBlend = FMath::FInterpTo(SlideBlend, In.bSliding ? 1.f : 0.f, Dt, 10.f);
	MantleBlend = FMath::FInterpTo(MantleBlend, In.bMantling ? 1.f : 0.f, Dt, 14.f);
	Location += FVector(-2.f, -2.f, -2.f) * SlideBlend + FVector(-6.f, 0.f, -14.f) * MantleBlend;
	Rotation += FRotator(0.f, 0.f, -14.f) * SlideBlend + FRotator(-35.f, 10.f, 0.f) * MantleBlend;

	// Inspect: show one side, then the other.
	if (In.InspectAlpha >= 0.f)
	{
		const float T = In.InspectAlpha;
		const float ToA = Window(T, 0.f, 0.15f);
		const float ToB = Window(T, 0.45f, 0.60f);
		const float Back = Window(T, 0.85f, 1.f);
		const FVector OffA(-4.f, -6.f, 2.f), OffB(-6.f, -4.f, 3.f);
		const FRotator RotA(0.f, 30.f, -55.f), RotB(15.f, -25.f, 40.f);
		const FVector Off = FMath::Lerp(FMath::Lerp(FVector::ZeroVector, OffA, ToA), OffB, ToB) * (1.f - Back);
		const FRotator Rot = (RotA * ToA * (1.f - ToB) + RotB * ToB) * (1.f - Back);
		Location += Off;
		Rotation += Rot;
	}

	// Reload
	Location += ReloadOffset;
	Rotation += ReloadRotation;

	// Equip: rise from below the screen.
	const float Lowered = 1.f - Window(In.EquipAlpha, 0.f, 1.f);
	Location += FVector(0.f, 0.f, -25.f) * Lowered;
	Rotation += FRotator(-45.f, 0.f, 0.f) * Lowered;

	Pose.GunLocation = Location;
	Pose.GunRotation = Rotation;
	return Pose;
}
