import type { FormEvent, ReactNode } from "react";
import { Dialog, IconButton, Portal } from "@chakra-ui/react";
import { X } from "lucide-react";

export type ModalProps = {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer: ReactNode;
  busy?: boolean;
  onClose: () => void;
  onSubmit?: (event: FormEvent) => void;
  role?: "dialog" | "alertdialog";
  initialFocusEl?: () => HTMLElement | null;
};

export function Modal({
  title,
  description,
  children,
  footer,
  busy = false,
  onClose,
  onSubmit,
  role = "dialog",
  initialFocusEl,
}: ModalProps) {
  return (
    <Dialog.Root
      open
      role={role}
      initialFocusEl={initialFocusEl}
      onOpenChange={({ open }) => {
        if (!open && !busy) onClose();
      }}
      placement="center"
      scrollBehavior="inside"
      closeOnEscape={!busy}
      closeOnInteractOutside={role === "dialog" && !busy}
    >
      <Portal>
        <Dialog.Backdrop bg="var(--overlay)" />
        <Dialog.Positioner p="16px">
          <Dialog.Content
            as={onSubmit ? "form" : "section"}
            onSubmit={onSubmit}
            aria-busy={busy}
            bg="var(--surface)"
            color="var(--ink)"
            border="1px solid var(--line)"
            borderRadius="var(--radius-12)"
            boxShadow="var(--shadow)"
            maxW="560px"
            w="100%"
          >
            <Dialog.Header p="24px" pb="16px" pr="64px">
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body px="24px" pb="24px">
              {description && (
                <Dialog.Description
                  color="var(--muted)"
                  fontSize="var(--font-size-14)"
                >
                  {description}
                </Dialog.Description>
              )}
              {children}
            </Dialog.Body>
            <Dialog.Footer
              flexWrap="wrap"
              px="24px"
              py="20px"
              gap="8px"
              borderTop="1px solid var(--line)"
            >
              {footer}
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <IconButton
                aria-label="Close dialog"
                top="16px"
                right="16px"
                variant="ghost"
                color="var(--muted)"
                _hover={{ bg: "var(--soft)" }}
                disabled={busy}
              >
                <X size={18} />
              </IconButton>
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
