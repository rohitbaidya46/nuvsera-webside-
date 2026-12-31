using UnrealBuildTool;

public class RCM : ModuleRules
{
	public RCM(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",
			"EnhancedInput",
			"NetCore",
			"PhysicsCore"
		});

		// Lets files include each other as "Character/RCMCharacter.h" etc.
		PublicIncludePaths.Add(ModuleDirectory);
	}
}
