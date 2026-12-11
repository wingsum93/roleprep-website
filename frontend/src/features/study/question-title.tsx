import { Box, Button as ChakraButton, Heading, Text } from "@chakra-ui/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Modal } from "../../components/modal";
import { Button } from "../../components/ui";

export function QuestionTitle({
  question,
  reading = false,
}: {
  question: string;
  reading?: boolean;
}) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);
  const [overflow, setOverflow] = useState(0);
  const [open, setOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    const text = textRef.current;
    if (!viewport || !text) return;
    const measure = () =>
      setOverflow(Math.max(0, text.scrollWidth - viewport.clientWidth));
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(text);
    measure();
    return () => observer.disconnect();
  }, [question]);

  async function copyQuestion() {
    try {
      await navigator.clipboard.writeText(question);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  return (
    <>
      <Heading
        as="h1"
        fontFamily={reading ? "var(--font-reading)" : "var(--font-heading)"}
        fontSize={
          reading
            ? { base: "26px", md: "34px" }
            : { base: "var(--font-size-18)", md: "var(--font-size-20)" }
        }
        fontWeight={reading ? "500" : undefined}
        lineHeight={reading ? "1.65" : "var(--line-height-1-5)"}
        letterSpacing={reading ? "0" : "var(--tracking-negative-0-35)"}
      >
        <ChakraButton
          unstyled
          type="button"
          display="block"
          w="100%"
          minW="0"
          minH="44px"
          p="0"
          border="0"
          bg="transparent"
          textAlign="left"
          font="inherit"
          color="inherit"
          aria-label={`View full question: ${question}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            setCopyStatus("idle");
            setOpen(true);
          }}
          _hover={{
            color: "var(--primary)",
            "& [data-question-text]": { animationPlayState: "paused" },
          }}
          _focusWithin={{
            "& [data-question-text]": { animationPlayState: "paused" },
          }}
        >
          <Box
            as="span"
            ref={viewportRef}
            display="block"
            overflow="hidden"
            whiteSpace={reading ? "normal" : "nowrap"}
          >
            <Box
              as="span"
              ref={textRef}
              data-question-text=""
              display="inline-block"
              w={reading ? "auto" : "max-content"}
              overflowWrap={reading ? "anywhere" : undefined}
              animation={
                !reading && overflow > 0
                  ? `question-marquee ${Math.max(6, overflow / 35 + 2)}s linear infinite alternate`
                  : "none"
              }
              animationPlayState={open ? "paused" : "running"}
              style={
                {
                  "--question-marquee-offset": `${-overflow}px`,
                } as CSSProperties
              }
            >
              {question}
            </Box>
          </Box>
        </ChakraButton>
      </Heading>
      {open && (
        <Modal
          title="Full question"
          description="Click the question to copy it to your clipboard."
          onClose={() => setOpen(false)}
          initialFocusEl={() => copyRef.current}
          footer={<Button onClick={() => setOpen(false)}>Close</Button>}
        >
          <ChakraButton
            unstyled
            ref={copyRef}
            type="button"
            aria-label="Copy question"
            onClick={() => void copyQuestion()}
            display="block"
            w="100%"
            mt="16px"
            p="12px"
            border="0"
            borderRadius="var(--radius-9)"
            bg="var(--soft)"
            color="var(--ink)"
            fontFamily="var(--font-heading)"
            fontSize="var(--font-size-18)"
            lineHeight="var(--line-height-1-6)"
            textAlign="left"
            whiteSpace="pre-wrap"
            overflowWrap="anywhere"
            userSelect="text"
            _hover={{ color: "var(--primary)" }}
          >
            {question}
          </ChakraButton>
          <Text
            role="status"
            mt="12px"
            minH="24px"
            fontSize="var(--font-size-14)"
            color={
              copyStatus === "error" ? "var(--danger-ink)" : "var(--muted)"
            }
          >
            {copyStatus === "copied" && "Question copied to clipboard."}
            {copyStatus === "error" &&
              "Could not copy. Select the question and copy it manually."}
          </Text>
        </Modal>
      )}
    </>
  );
}
