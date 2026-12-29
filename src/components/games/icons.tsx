import {
  Box, Brain, Car, CircleDot, Compass, Crosshair, Flag, Gamepad2, Globe, Puzzle, Smile, Sparkles, Swords, Trophy, Users, type LucideIcon,
} from "lucide-react";

/** Category icon keys (GameCategory.icon) → icons. Unknown keys fall back to a gamepad. */
const ICONS: Record<string, LucideIcon> = {
  flag: Flag, car: Car, swords: Swords, crosshair: Crosshair, puzzle: Puzzle, trophy: Trophy, box: Box, users: Users,
  globe: Globe, smile: Smile, "circle-dot": CircleDot, compass: Compass, brain: Brain, sparkles: Sparkles, gamepad: Gamepad2,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Gamepad2;
  return <Icon className={className} aria-hidden />;
}
