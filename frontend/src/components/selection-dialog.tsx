import { useState, type ReactNode } from "react";
import {
  Box,
  Button,
  Dialog,
  IconButton,
  Portal,
  RadioGroup,
  Stack,
  Text,
} from "@chakra-ui/react";
import { X } from "lucide-react";
import { useAction } from "../hooks";

const buttonStyle = {
  borderRadius: "var(--radius-7)",
  fontSize: "var(--font-size-12)",
  fontWeight: "var(--font-weight-600)",
  minH: "43px",
  px: "17px",
  gap: "9px",
  border: "1px solid var(--line)",
  bg: "var(--surface)",
  color: "var(--ink)",
  _hover: { bg: "var(--soft)" },
  _focusVisible: {
    outline: "3px solid var(--focus-ring)",
    outlineOffset: "4px",
  },
};

type SelectionDialogProps = {
  title: string;
  description: string;
  groupLabel: string;
  closeLabel: string;
  trigger: ReactNode;
  current: string;
  options: {
    value: string;
    label: string;
    description: string;
    disabled?: boolean;
  }[];
  disabled?: boolean;
  children?: ReactNode;
  onConfirm: (value: string) => Promise<void>;
};

export function SelectionDialog(props: SelectionDialogProps) {
  return <SelectionDialogContent {...props} />;
}

function SelectionDialogContent({
  title,
  description,
  groupLabel,
  closeLabel,
  trigger,
  current,
  options,
  disabled,
  children,
  onConfirm,
}: SelectionDialogProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(current);
  const action = useAction();

  async function save() {
    if (selected === current) {
      setOpen(false);
      return;
    }
    await action.run(async () => {
      await onConfirm(selected);
      setOpen(false);
    });
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (action.busy) return;
        if (next) {
          setSelected(current);
          action.clear();
        }
        setOpen(next);
      }}
      placement="center"
      scrollBehavior="inside"
      closeOnEscape={!action.busy}
      closeOnInteractOutside={!action.busy}
    >
      <Dialog.Trigger asChild>
        <Button {...buttonStyle} disabled={disabled}>
          {trigger}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop bg="var(--overlay)" />
        <Dialog.Positioner p="16px">
          <Dialog.Content
            bg="var(--surface)"
            color="var(--ink)"
            border="1px solid var(--line)"
            borderRadius="var(--radius-12)"
            boxShadow="var(--shadow)"
            maxW="520px"
            w="100%"
          >
            <Dialog.Header p="24px" pb="16px">
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body px="24px" pb="24px">
              <Dialog.Description
                color="var(--muted)"
                mb="20px"
                fontSize="var(--font-size-14)"
              >
                {description}
              </Dialog.Description>
              <RadioGroup.Root
                aria-label={groupLabel}
                value={selected}
                onValueChange={({ value }) => value && setSelected(value)}
                disabled={action.busy}
              >
                <Stack gap="10px">
                  {options.map((option) => (
                    <RadioGroup.Item
                      key={option.value}
                      value={option.value}
                      disabled={option.disabled}
                      display="flex"
                      alignItems="center"
                      gap="12px"
                      p="16px"
                      border="1px solid var(--line)"
                      borderRadius="var(--radius-8)"
                      cursor="pointer"
                      _checked={{
                        borderColor: "var(--border-selected)",
                        bg: "var(--accent)",
                      }}
                      _disabled={{ opacity: 0.6, cursor: "not-allowed" }}
                    >
                      <RadioGroup.ItemHiddenInput />
                      <RadioGroup.ItemIndicator
                        borderStyle="solid"
                        borderWidth="1px"
                        borderColor="var(--radio-border)"
                        _checked={{
                          bg: "var(--primary)",
                          borderColor: "var(--primary)",
                          color: "var(--on-primary)",
                        }}
                        _focusVisible={{
                          outline: "3px solid var(--focus-ring)",
                          outlineOffset: "4px",
                        }}
                      />
                      <RadioGroup.ItemText as="span" minW="0">
                        <Text
                          as="span"
                          display="block"
                          overflowWrap="anywhere"
                          fontWeight="var(--font-weight-600)"
                        >
                          {option.label}
                          {option.value === current ? " · Current" : ""}
                        </Text>
                        <Text
                          as="span"
                          display="block"
                          color="var(--muted)"
                          fontSize="var(--font-size-12)"
                          overflowWrap="anywhere"
                        >
                          {option.description}
                        </Text>
                      </RadioGroup.ItemText>
                    </RadioGroup.Item>
                  ))}
                </Stack>
              </RadioGroup.Root>
              {children && (
                <Box
                  mt="16px"
                  color="var(--primary)"
                  fontSize="var(--font-size-12)"
                >
                  {children}
                </Box>
              )}
              {action.error && (
                <Box
                  role="alert"
                  mt="16px"
                  p="12px"
                  bg="var(--error-bg)"
                  color="var(--error-ink)"
                  borderRadius="var(--radius-7)"
                >
                  {action.error}
                </Box>
              )}
            </Dialog.Body>
            <Dialog.Footer
              px="24px"
              py="20px"
              gap="8px"
              borderTop="1px solid var(--line)"
            >
              <Dialog.ActionTrigger asChild>
                <Button {...buttonStyle} disabled={action.busy}>
                  Cancel
                </Button>
              </Dialog.ActionTrigger>
              <Button
                {...buttonStyle}
                bg="var(--primary)"
                color="var(--on-primary)"
                borderColor="var(--primary)"
                _hover={{ filter: "brightness(1.08)" }}
                disabled={
                  action.busy ||
                  !options.some(
                    (option) => option.value === selected && !option.disabled,
                  )
                }
                loading={action.busy}
                onClick={() => void save()}
              >
                OK
              </Button>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <IconButton
                aria-label={closeLabel}
                position="absolute"
                top="16px"
                right="16px"
                variant="ghost"
                color="var(--muted)"
                _hover={{ bg: "var(--soft)" }}
                disabled={action.busy}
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
