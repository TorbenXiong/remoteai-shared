import { uiText } from "../localization/uiText";
import { Badge } from "antd";
import { Info } from "lucide-react";
import type { CliUpdatePolicy } from "../cli/installerState";

export function CliUpdateIcon({ version, release, policy }: {
  version: string | null; release: { version: string } | null; policy?: CliUpdatePolicy;
}) {
  const automatic = !policy || policy.mode === "automatic";
  const available = automatic && Boolean(version && release && release.version !== version);
  return <Badge dot={available} offset={[1, 0]} styles={{ root: { display: "inline-flex" } }}
    title={available ? uiText("client.composer.updateAvailable") : undefined}>
    <Info size={16} />
  </Badge>;
}
