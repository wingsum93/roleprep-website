import { ChevronDown, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { api, unwrap } from "../../api/client";
import { SelectionDialog } from "../../components/selection-dialog";
import { useWorkspace } from "../../hooks/workspace";

export function AgentSwitcher({ disabled }: { disabled?: boolean }) {
  const { boot, reload } = useWorkspace();
  const current = boot.settings.activeAgent;
  const options = boot.settings.agents.map((agent) => {
    const provider = boot.providers.find((p) => p.id === agent.providerId);
    const model = provider?.models.find((m) => m.id === agent.modelId);
    const available = !!provider?.hasApiKey && !!model;
    return {
      value: agent.slot,
      label: agent.slot.replace("agent", "Agent "),
      description:
        (model
          ? `${provider?.displayName} · ${model.displayName}`
          : "Choose a provider and model in Settings") +
        (available ? "" : " · Configuration required"),
      disabled: !available,
    };
  });
  return (
    <SelectionDialog
      title="Switch agent"
      description="Choose the agent for ideas, questions, and reference answers."
      groupLabel="Available agents"
      closeLabel="Close agent selection"
      trigger={
        <>
          <Sparkles size={16} />
          Switch agent · {current.replace("agent", "Agent ")}
          <ChevronDown size={16} />
        </>
      }
      current={current}
      options={options}
      disabled={disabled}
      onConfirm={async (activeAgent) => {
        await unwrap(api.PATCH("/api/settings", { body: { activeAgent } }));
        reload();
      }}
    >
      {options.some((option) => option.disabled) && (
        <Link to="/settings">Configure agents in Settings</Link>
      )}
    </SelectionDialog>
  );
}
