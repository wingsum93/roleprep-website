import { Box, Flex, Text } from "@chakra-ui/react";
import { ArrowLeft, Check, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "../../components/ui";
import { QuestionTitle } from "./question-title";

const fontSizes = [16, 18, 20, 22, 24];
const preferenceKey = "roleprep-reading-font-size";

export function AnswerReader({
  ideaId,
  question,
  role,
  topic,
  position,
  answer,
  children,
}: {
  ideaId: string;
  question: string;
  role: string;
  topic: string;
  position?: number;
  answer?: string;
  children: ReactNode;
}) {
  const [fontSize, setFontSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(preferenceKey));
      return fontSizes.includes(saved) ? saved : 18;
    } catch {
      return 18;
    }
  });
  const [progress, setProgress] = useState(0);
  const chapter = String(position ?? 1).padStart(2, "0");

  const readingMinutes = useMemo(() => {
    if (!answer) return 0;
    return Math.max(1, Math.round(answer.replace(/\s+/g, "").length / 400));
  }, [answer]);

  useEffect(() => {
    let frame = 0;
    function measure() {
      frame = 0;
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      setProgress(
        scrollable > 0
          ? Math.min(1, Math.max(0, window.scrollY / scrollable))
          : 0,
      );
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [answer]);

  function resizeText(direction: number) {
    const next = fontSizes[fontSizes.indexOf(fontSize) + direction];
    if (!next) return;
    setFontSize(next);
    try {
      localStorage.setItem(preferenceKey, String(next));
    } catch {
      // Reading controls remain available when browser storage is disabled.
    }
  }

  return (
    <Box
      className="answer-page"
      maxW="980px"
      mx="auto"
      color="var(--reader-ink)"
    >
      <Box
        as="nav"
        aria-label="Reading controls"
        className="reader-bar"
        fontSize="var(--font-size-12)"
        color="var(--reader-muted)"
      >
        <Flex align="center" gap="16px" minH="56px">
          <Box
            asChild
            className="reader-back"
            display="inline-flex"
            alignItems="center"
            gap="8px"
            minH="44px"
            flexShrink={0}
          >
            <Link to={`/ideas/${ideaId}`}>
              <ArrowLeft size={15} />
              <span>Back to questions</span>
            </Link>
          </Box>
          <Text className="reader-bar-title" aria-hidden="true">
            <span className="reader-bar-chapter">Chapter {chapter}</span>
            <span className="reader-bar-dot">/</span>
            <span className="reader-bar-topic">{topic}</span>
          </Text>
          <Flex align="center" gap="12px" ml="auto" flexShrink={0}>
            {answer && (
              <Text className="reader-percent" aria-hidden="true">
                {Math.round(progress * 100)}%
              </Text>
            )}
            <Flex className="reader-size" role="group" aria-label="Text size">
              <Button
                variant="ghost"
                aria-label="Decrease text size"
                disabled={fontSize === fontSizes[0]}
                onClick={() => resizeText(-1)}
                p="0"
                minW="34px"
                minH="34px"
                color="var(--reader-muted)"
                borderRadius="50%"
              >
                <Minus size={13} />
                <span aria-hidden="true" className="reader-size-small">
                  A
                </span>
              </Button>
              <Text
                role="status"
                aria-live="polite"
                minW="38px"
                textAlign="center"
                fontSize="11px"
                aria-label={`Text size ${fontSize} pixels`}
              >
                {fontSize}px
              </Text>
              <Button
                variant="ghost"
                aria-label="Increase text size"
                disabled={fontSize === fontSizes.at(-1)}
                onClick={() => resizeText(1)}
                p="0"
                minW="34px"
                minH="34px"
                color="var(--reader-muted)"
                borderRadius="50%"
              >
                <span aria-hidden="true" className="reader-size-large">
                  A
                </span>
                <Plus size={13} />
              </Button>
            </Flex>
          </Flex>
        </Flex>
        <Box className="reader-progress" aria-hidden="true">
          <Box
            className="reader-progress-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </Box>
      </Box>

      <Box
        as="article"
        aria-label="Question and reference answer"
        className="answer-paper"
      >
        <Box as="header" className="reader-header">
          <Text className="reader-kicker">
            <span className="reader-kicker-line" aria-hidden="true" />
            Chapter {chapter}
          </Text>
          <Text className="reader-byline">
            <span>{role}</span>
            <span className="reader-byline-dot" aria-hidden="true">
              /
            </span>
            <span>{topic}</span>
          </Text>
          <QuestionTitle key={question} question={question} reading />
          <Flex className="reader-meta" align="center" wrap="wrap">
            {readingMinutes > 0 && <span>{readingMinutes} min read</span>}
            {answer && (
              <span className="reader-saved">
                <Check size={12} />
                Reference answer saved
              </span>
            )}
            <span>Read at your own pace</span>
          </Flex>
        </Box>

        <Box className="reader-body">{children}</Box>

        {answer && (
          <>
            <Box className="reader-divider" aria-hidden="true">
              <span className="reader-divider-line" />
              <Text as="span" className="reader-divider-label">
                Reference answer
              </Text>
              <span className="reader-divider-line" />
            </Box>
            <Box
              className="markdown reader-prose"
              fontFamily="var(--font-reading)"
              fontSize={`${fontSize}px`}
              lineHeight="2"
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {answer}
              </ReactMarkdown>
            </Box>
            <Box
              as="footer"
              className="reader-end"
              textAlign="center"
              color="var(--reader-muted)"
            >
              <Text className="reader-end-mark" aria-hidden="true">
                · · ·
              </Text>
              <Text className="reader-end-note">
                A reference to learn from, at your own pace.
              </Text>
              <Box
                asChild
                className="reader-return"
                display="inline-flex"
                alignItems="center"
                gap="8px"
                mt="20px"
                minH="44px"
                fontSize="12px"
              >
                <Link to={`/ideas/${ideaId}`}>
                  <ArrowLeft size={14} />
                  Return to questions
                </Link>
              </Box>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
