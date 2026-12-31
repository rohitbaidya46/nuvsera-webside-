#pragma once

#include "CoreMinimal.h"

DECLARE_LOG_CATEGORY_EXTERN(LogRCM, Log, All);

/**
 * Bullet trace channel. Declared in Config/DefaultEngine.ini as "Weapon" (GameTraceChannel1).
 * World geometry blocks it by default. Characters ignore it on their capsule and mesh and
 * block it only with their head and body hitboxes.
 */
#define ECC_RCMWeapon ECC_GameTraceChannel1
