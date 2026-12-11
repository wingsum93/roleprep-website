import type { FormEvent } from "react";
import { Modal, type ModalProps } from "./modal";

export function FormDialog(
  props: Omit<ModalProps, "onSubmit" | "role"> & {
    onSubmit: (event: FormEvent) => void;
  },
) {
  return <Modal {...props} />;
}
