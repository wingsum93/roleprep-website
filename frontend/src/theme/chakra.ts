import { createSystem, defaultConfig } from "@chakra-ui/react";

const focusStyle = {
  outline: "3px solid var(--focus-ring)",
  outlineOffset: "4px",
  boxShadow: "none",
};
const inputStyle = {
  display: "block",
  width: "100%",
  minWidth: 0,
  border: "1px solid var(--line)",
  borderRadius: "var(--radius-7)",
  bg: "var(--surface)",
  color: "var(--ink)",
  px: "13px",
  py: "12px",
  fontSize: "var(--font-size-13)",
  lineHeight: "var(--line-height-1-5)",
  _focusVisible: focusStyle,
  _readOnly: { bg: "var(--soft)", color: "var(--muted)" },
  _placeholder: { color: "var(--muted)", opacity: 1 },
  _disabled: { opacity: 0.5, cursor: "not-allowed" },
};

// Keep the existing site's global styles and appearance controls in charge.
export const chakraSystem = createSystem(
  { ...defaultConfig, preflight: false, globalCss: {} },
  {
    theme: {
      recipes: {
        button: {
          base: {
            borderRadius: "var(--radius-7)",
            borderWidth: "1px",
            borderStyle: "solid",
            borderColor: "var(--primary)",
            fontWeight: "var(--font-weight-600)",
            lineHeight: "var(--line-height-1-5)",
            cursor: "pointer",
            whiteSpace: "nowrap",
            _focusVisible: focusStyle,
            _disabled: { opacity: 0.5, cursor: "not-allowed" },
          },
          variants: {
            size: {
              md: {
                h: "auto",
                minH: "43px",
                px: "17px",
                py: "12px",
                gap: "9px",
                fontSize: "var(--font-size-12)",
              },
            },
            variant: {
              solid: {
                bg: "var(--primary)",
                color: "var(--on-primary)",
                _hover: { filter: "brightness(1.08)" },
              },
              outline: {
                bg: "var(--surface)",
                color: "var(--ink)",
                borderColor: "var(--line)",
                _hover: { bg: "var(--soft)" },
              },
              ghost: {
                bg: "transparent",
                color: "var(--muted)",
                borderColor: "transparent",
                _hover: { bg: "var(--soft)" },
              },
            },
          },
        },
        input: {
          base: inputStyle,
          variants: {
            size: {
              md: {
                h: "auto",
                minH: "44px",
                px: "13px",
                py: "12px",
                fontSize: "var(--font-size-13)",
              },
            },
            variant: {
              outline: { bg: "var(--surface)", borderColor: "var(--line)" },
            },
          },
        },
        textarea: {
          base: { ...inputStyle, resize: "vertical" },
          variants: {
            size: {
              md: { px: "13px", py: "12px", fontSize: "var(--font-size-13)" },
            },
            variant: {
              outline: { bg: "var(--surface)", borderColor: "var(--line)" },
            },
          },
        },
      },
      slotRecipes: {
        fieldset: {
          slots: ["root", "legend", "content", "helperText", "errorText"],
          base: { root: { gap: "0", width: "100%" } },
        },
        field: {
          slots: [
            "root",
            "label",
            "helperText",
            "errorText",
            "requiredIndicator",
          ],
          base: {
            root: { gap: "8px", mt: "18px" },
            label: {
              fontSize: "var(--font-size-12)",
              fontWeight: "var(--font-weight-550)",
              color: "var(--ink)",
              lineHeight: "var(--line-height-1-5)",
            },
            helperText: {
              fontSize: "var(--font-size-12)",
              color: "var(--muted)",
              lineHeight: "var(--line-height-1-6)",
            },
          },
        },
        radioGroup: {
          slots: [
            "root",
            "label",
            "item",
            "itemText",
            "itemControl",
            "indicator",
          ],
          base: {
            itemControl: {
              border: "1px solid var(--radio-border)",
              _checked: {
                bg: "var(--primary)",
                color: "var(--on-primary)",
                borderColor: "var(--primary)",
              },
              _focusVisible: focusStyle,
            },
          },
          variants: { size: { md: { itemControl: { boxSize: "17px" } } } },
        },
      },
      tokens: {
        fonts: {
          body: { value: "var(--font-body)" },
          heading: { value: "var(--font-heading)" },
        },
      },
    },
  },
);
