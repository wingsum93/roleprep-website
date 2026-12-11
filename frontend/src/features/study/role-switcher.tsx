import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { api, unwrap } from "../../api/client";
import { SelectionDialog } from "../../components/selection-dialog";
import { useWorkspace } from "../../hooks/workspace";

export function RoleSwitcher({ disabled }: { disabled?: boolean }) {
  const { boot, reload } = useWorkspace();
  return (
    <SelectionDialog
      title="Change role"
      description="Choose the role you want to prepare for. Each role keeps its own ideas, questions, and answers."
      groupLabel="Available roles"
      closeLabel="Close role selection"
      trigger={
        <>
          Change role <ChevronDown size={16} />
        </>
      }
      current={boot.activeRoleId}
      options={boot.roles.map((role) => ({
        value: role.id,
        label: role.name,
        description: `${role.targetLevel} · ${role.ideaCount} ideas · ${role.questionCountPerIdea} questions per idea`,
      }))}
      disabled={disabled}
      onConfirm={async (roleId) => {
        await unwrap(
          api.POST("/api/roles/{roleId}/activate", {
            params: { path: { roleId } },
          }),
        );
        reload();
      }}
    >
      <Link to="/roles/new">Create role</Link>
    </SelectionDialog>
  );
}
