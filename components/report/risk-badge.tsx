import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type RiskLevel = "high" | "medium" | "low";

const STYLE: Record<RiskLevel, { className: string; Icon: typeof CircleAlert }> = {
  high: { className: "border-risk-high/30 bg-risk-high-bg text-risk-high", Icon: CircleAlert },
  medium: { className: "border-risk-medium/30 bg-risk-medium-bg text-risk-medium", Icon: TriangleAlert },
  low: { className: "border-risk-low/30 bg-risk-low-bg text-risk-low", Icon: CircleCheck },
};

/** Risk level shown with icon and text, never by colour alone. */
export function RiskBadge({ level, label, size = "md" }: { level: RiskLevel; label: string; size?: "md" | "lg" }) {
  const { className, Icon } = STYLE[level];
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border font-semibold",
        size === "lg" ? "px-4 py-1.5 text-base" : "px-3 py-1 text-sm",
        className,
      )}
    >
      <Icon aria-hidden="true" className={size === "lg" ? "size-5" : "size-4"} />
      {label}
    </span>
  );
}

/** Same colours for CVE severities. */
export const severityLevel = (severity: string | null): RiskLevel =>
  severity === "CRITICAL" || severity === "HIGH" ? "high" : severity === "MEDIUM" ? "medium" : "low";
