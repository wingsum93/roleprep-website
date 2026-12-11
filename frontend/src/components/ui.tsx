import type { ReactNode, Ref } from "react";
import {
  Button as ChakraButton,
  IconButton,
  Field,
  HStack,
  NumberInput,
  type ButtonProps,
} from "@chakra-ui/react";
import {
  ArrowRight,
  LoaderCircle,
  X,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Link, type To } from "react-router-dom";
export function Button({
  secondary = false,
  className = "",
  type = "button",
  variant = secondary ? "outline" : "solid",
  ...props
}: ButtonProps & { secondary?: boolean; ref?: Ref<HTMLButtonElement> }) {
  return (
    <ChakraButton
      {...props}
      type={type}
      variant={variant}
      className={`button ${secondary ? "secondary" : ""} ${className}`}
    />
  );
}

export function ButtonLink({
  to,
  children,
  ...props
}: ButtonProps & { to: To; secondary?: boolean }) {
  return (
    <Button {...props} asChild>
      <Link to={to}>{children}</Link>
    </Button>
  );
}

export function ErrorMessage({
  message,
  onDismiss,
}: {
  message?: string;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="error" role="alert">
      <AlertCircle size={18} />
      <span>
        {message} <Link to="/settings">Check settings</Link>
      </span>
      {onDismiss && (
        <IconButton
          unstyled
          className="icon-button"
          aria-label="Dismiss error"
          onClick={onDismiss}
        >
          <X size={16} />
        </IconButton>
      )}
    </div>
  );
}
export function Loading({
  label = "Opening your workspace…",
}: {
  label?: string;
}) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={26} />
      <span>{label}</span>
    </div>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Sparkles size={25} />
      </span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function CountInput({
  label,
  value,
  onChange,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  max: number;
}) {
  const stepperStyle = {
    minW: "38px",
    minH: "42px",
    border: 0,
    bg: "var(--soft)",
    color: "var(--ink)",
    fontSize: "var(--font-size-17)",
    cursor: "pointer",
    _disabled: { opacity: 0.5, cursor: "not-allowed" },
  };
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <NumberInput.Root
        unstyled
        w="100%"
        min={1}
        max={max}
        step={1}
        formatOptions={{ maximumFractionDigits: 0 }}
        value={String(value)}
        onValueChange={({ valueAsNumber }) =>
          onChange(
            Math.min(
              max,
              Math.max(
                1,
                Number.isFinite(valueAsNumber) ? Math.round(valueAsNumber) : 1,
              ),
            ),
          )
        }
      >
        <HStack
          gap="0"
          border="1px solid var(--line)"
          borderRadius="var(--radius-7)"
          overflow="hidden"
        >
          <NumberInput.DecrementTrigger asChild>
            <IconButton
              unstyled
              {...stepperStyle}
              aria-label={`Decrease ${label}`}
              disabled={value <= 1}
            >
              −
            </IconButton>
          </NumberInput.DecrementTrigger>
          <NumberInput.Input
            inputMode="numeric"
            pattern="[0-9]+"
            aria-label={label}
            textAlign="center"
            w="100%"
            minW="0"
            border="0"
            borderRadius="0"
            px="0"
            py="10px"
            bg="var(--surface)"
            color="var(--ink)"
            fontSize="var(--font-size-13)"
            lineHeight="var(--line-height-1-5)"
            _focusVisible={{
              outline: "3px solid var(--focus-ring)",
              outlineOffset: "-3px",
            }}
          />
          <NumberInput.IncrementTrigger asChild>
            <IconButton
              unstyled
              {...stepperStyle}
              aria-label={`Increase ${label}`}
              disabled={value >= max}
            >
              +
            </IconButton>
          </NumberInput.IncrementTrigger>
        </HStack>
      </NumberInput.Root>
      <Field.HelperText>Between 1 and {max}</Field.HelperText>
    </Field.Root>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="lede">{description}</p>}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </header>
  );
}
export function TextLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link" to={to}>
      {children}
      <ArrowRight size={16} />
    </Link>
  );
}
