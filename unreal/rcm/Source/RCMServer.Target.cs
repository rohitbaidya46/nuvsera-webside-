using UnrealBuildTool;
using System.Collections.Generic;

// Dedicated server build. Needs Unreal Engine built from source (the Epic Launcher
// version cannot build Server targets). In the editor, "Play As Client" already runs
// a dedicated server, so this is only needed for real server builds.
public class RCMServerTarget : TargetRules
{
	public RCMServerTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Server;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
		ExtraModuleNames.Add("RCM");
	}
}
