#pragma once

#include "CoreMinimal.h"

/**
 * Pure weapon maths, kept free of actors so it can be unit tested
 * (see Tests/RCMWeaponTests.cpp).
 */
namespace RCMWeaponMath
{
	/** Linear damage falloff: Near up to StartCm, Far from EndCm on. */
	inline float DamageAtDistance(float DistanceCm, float Near, float Far, float StartCm, float EndCm)
	{
		const float Alpha = FMath::Clamp((DistanceCm - StartCm) / FMath::Max(1.f, EndCm - StartCm), 0.f, 1.f);
		return FMath::Lerp(Near, Far, Alpha);
	}

	/**
	 * Which recoil pattern step a shot uses. Shots past the end of the pattern repeat its
	 * last LoopLength steps. ShotIndex starts at 0. Returns -1 for an empty pattern.
	 */
	inline int32 RecoilPatternIndex(int32 ShotIndex, int32 PatternCount, int32 LoopLength)
	{
		if (PatternCount <= 0)
		{
			return -1;
		}
		ShotIndex = FMath::Max(0, ShotIndex);
		if (ShotIndex < PatternCount)
		{
			return ShotIndex;
		}
		const int32 Loop = FMath::Clamp(LoopLength, 1, PatternCount);
		return (PatternCount - Loop) + ((ShotIndex - PatternCount) % Loop);
	}

	/** Smooth 0..1 ramp between A and B (smoothstep). */
	inline float Window(float T, float A, float B)
	{
		if (B <= A)
		{
			return T >= B ? 1.f : 0.f;
		}
		const float X = FMath::Clamp((T - A) / (B - A), 0.f, 1.f);
		return X * X * (3.f - 2.f * X);
	}
}
