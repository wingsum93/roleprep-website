import { useRef, type ReactNode } from "react";
import { Modal } from "./modal";
import { Button } from "./ui";

export function ConfirmationDialog({
  title,
  description,
  children,
  cancelLabel,
  confirmLabel,
  onClose,
  onConfirm,
  busy = false,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Modal
      title={title}
      description={description}
      role="alertdialog"
      initialFocusEl={() => cancelRef.current}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button ref={cancelRef} secondary onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
