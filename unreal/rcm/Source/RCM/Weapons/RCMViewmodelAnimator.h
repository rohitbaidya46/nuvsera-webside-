#pragma once

#include "CoreMinimal.h"

/** Everything the first-person view model needs to know this frame (owning client only). */
struct FRCMViewmodelInput
{
	float DeltaSeconds = 0.f;
	/** World time, for idle breathing. */
	float Time = 0.f;
	float AimAlpha = 0.f;
	float SprintAlpha = 0.f;
	/** Ground speed divided by sprint speed (0..1). */
	float Speed01 = 0.f;
	/** cm/s, positive = up. */
	float VerticalSpeed = 0.f;
	bool bOnGround = true;
	bool bSliding = false;
	bool bMantling = false;
	/** 0..1 through a reload, or negative when not reloading. */
	float ReloadAlpha = -1.f;
	bool bEmptyReload = false;
	/** 0..1 through an inspect, or negative. */
	float InspectAlpha = -1.f;
	/** 0 = lowered (just spawned), 1 = ready. */
	float EquipAlpha = 1.f;
	/** This frame's look input in degrees, for sway. */
	float LookYaw = 0.f;
	float LookPitch = 0.f;
};

/** Output pose. Gun transform is FPRoot relative to the camera; the rest is relative to FPRoot. */
struct FRCMViewmodelPose
{
	FVector GunLocation = FVector::ZeroVector;
	FRotator GunRotation = FRotator::ZeroRotator;
	FVector LeftHandLocation = FVector::ZeroVector;
	FRotator LeftHandRotation = FRotator::ZeroRotator;
	FVector MagLocation = FVector::ZeroVector;
	bool bMagVisible = true;
	/** How far the charging handle is pulled back (cm). */
	float ChargingHandleBack = 0.f;
};

/** Sound cues along the reload timeline. */
enum class ERCMReloadCue : uint8
{
	MagOut,
	MagIn,
	BoltBack,
	BoltForward,
	Count
};

/**
 * Procedural first-person animation: hip and ADS positions, sprint pose, walk bob, look sway,
 * idle breathing, firing kick, jump and landing, slide tilt, mantle, equip, inspect, and
 * tactical and empty reloads with a moving left hand, magazine and charging handle.
 *
 * It is plain C++ with no assets. It gives good feel for the prototype and can stay as the
 * additive layer on top of real animations later (Control Rig / Anim Blueprint).
 */
class RCM_API FRCMViewmodelAnimator
{
public:
	// Base positions (cm / degrees, relative to the camera). The weapon copies its own values in.
	FVector HipOffset = FVector(30.f, 13.f, -15.f);
	FVector AdsOffset = FVector(24.f, 0.f, -5.6f);
	FVector SprintOffset = FVector(-4.f, -5.f, -4.f);
	FRotator SprintRotation = FRotator(-12.f, -28.f, 8.f);

	// Rig points (relative to FPRoot).
	FVector LeftHandGrip = FVector(16.f, 0.f, -4.f);
	FVector MagRest = FVector(4.f, 0.f, -9.f);
	FVector ChargingHandle = FVector(-16.f, -3.f, 7.f);

	/** Back to rest (new weapon, respawn). */
	void Reset();
	/** Adds one shot's kick. */
	void AddShotKick(float Aim);
	/** The character landed; Impact is 0..1. */
	void AddLanding(float Impact);
	FRCMViewmodelPose Update(const FRCMViewmodelInput& In);

	/** The reload part of the pose at a point T (0..1) of the reload. Pure, for tests. */
	static void EvaluateReload(float T, bool bEmpty, const FVector& Grip, const FVector& MagRestPos, const FVector& Handle,
		FVector& OutGunOffset, FRotator& OutGunRotation, FVector& OutHand, FVector& OutMag, bool& bOutMagVisible, float& OutHandleBack);

	/** When a cue plays (0..1 through the reload), or a negative value if the reload has none. */
	static float CueTime(ERCMReloadCue Cue, bool bEmpty);

private:
	FRotator Sway = FRotator::ZeroRotator;
	float KickBack = 0.f;
	float KickPitch = 0.f;
	float KickRoll = 0.f;
	float BobTime = 0.f;
	float LandDip = 0.f;
	float AirOffset = 0.f;
	float SlideBlend = 0.f;
	float MantleBlend = 0.f;
};
