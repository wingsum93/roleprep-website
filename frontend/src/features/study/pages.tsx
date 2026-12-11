import {
  Button as ChakraButton,
  IconButton,
  Field,
  Fieldset,
  Input,
  Textarea,
  RadioGroup,
} from "@chakra-ui/react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Circle,
  Command,
  Lightbulb,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, operationId, unwrap, type Schema } from "../../api/client";
import { useResource, useAction } from "../../hooks";
import { useWorkspace } from "../../hooks/workspace";
import {
  Button,
  ButtonLink,
  CountInput,
  Empty,
  ErrorMessage,
  Loading,
  PageHeading,
  TextLink,
} from "../../components/ui";
import { statusLabel } from "../../components/format";
import { AgentSwitcher } from "./agent-switcher";
import { RoleSwitcher } from "./role-switcher";
import { FormDialog } from "../../components/form-dialog";
import { ConfirmationDialog } from "../../components/confirmation-dialog";
import { QuestionTitle } from "./question-title";

export function Onboarding() {
  const { reload } = useWorkspace();
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState("senior-ios-engineer");
  const presets = useResource("presets", (signal) =>
    unwrap(api.GET("/api/presets", { signal })),
  );
  const action = useAction();
  return (
    <div className="onboarding">
      <div className="onboard-story">
        <div className="brand">
          <span className="brand-icon">
            <Command size={22} />
          </span>
          RolePrep.
        </div>
        <div className="onboard-copy">
          <p className="eyebrow">PREPARATION, WITH PURPOSE</p>
          <h1>
            A clearer path to
            <br />
            your next chapter.
          </h1>
          <p>
            Turn a role into a focused collection of ideas, questions, and
            thoughtful answers. Make space for the preparation that matters.
          </p>
          <div className="notebook-art" aria-hidden="true">
            <span className="art-label">YOUR PREPARATION NOTES</span>
            <h3>
              One good question
              <br />
              can open a door.
            </h3>
            <div className="art-line" />
            <div className="art-line short" />
            <span className="art-spark">
              <Sparkles size={32} />
            </span>
            <span className="art-note">A little more ready.</span>
          </div>
        </div>
        <small>YOUR NEXT CHAPTER STARTS HERE</small>
      </div>
      <section className="onboard-form">
        <span className="step-label">
          STEP {step + 1} OF 2{" "}
          <span className={`step-dot ${step === 0 ? "selected" : ""}`} />
          <span className={`step-dot ${step === 1 ? "selected" : ""}`} />
        </span>
        {step === 0 ? (
          <>
            <h2>
              Good preparation
              <br />
              starts with direction.
            </h2>
            <p className="lede">
              Choose your target role. Explore the ideas that matter. Build
              confidence, one question at a time.
            </p>
            <div className="intro-steps">
              <p>
                <span>01</span> Start with a role that fits your next move.
              </p>
              <p>
                <span>02</span> Explore a focused set of preparation ideas.
              </p>
              <p>
                <span>03</span> Generate questions and reference answers.
              </p>
            </div>
            <Button onClick={() => setStep(1)}>
              Find my starting point <ArrowRight size={17} />
            </Button>
            <p className="fine-print">
              No API key needed to explore your first topics.
            </p>
          </>
        ) : (
          <>
            <h2>
              What are you
              <br />
              getting ready for?
            </h2>
            <p className="lede">
              Start with a curated role. You can create more roles later.
            </p>
            {presets.loading ? (
              <Loading />
            ) : presets.error ? (
              <>
                <ErrorMessage message={presets.error} />
                <Button onClick={presets.reload}>Retry</Button>
              </>
            ) : (
              <RadioGroup.Root
                disabled={action.busy}
                className="preset-options"
                name="preset"
                value={chosen}
                onValueChange={({ value }) => value && setChosen(value)}
              >
                <RadioGroup.Label className="sr-only">
                  Target role
                </RadioGroup.Label>
                {presets.data?.map((p) => (
                  <RadioGroup.Item
                    value={p.id}
                    className={`preset-option ${chosen === p.id ? "selected" : ""}`}
                    key={p.id}
                  >
                    <RadioGroup.ItemHiddenInput />
                    <RadioGroup.ItemText as="span">
                      <strong>{p.name}</strong>
                      <small>
                        {p.targetLevel} · {p.ideas.length} preparation ideas
                      </small>
                    </RadioGroup.ItemText>
                    <RadioGroup.ItemIndicator className="radio-mark" />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            )}
            <ErrorMessage message={action.error} />
            <div className="form-actions">
              <Button
                secondary
                disabled={action.busy}
                onClick={() => setStep(0)}
              >
                <ArrowLeft size={16} />
                Back
              </Button>
              <Button
                disabled={action.busy || !presets.data?.length}
                onClick={() => {
                  void action.run(async () => {
                    await unwrap(
                      api.POST("/api/onboarding", {
                        body: { presetId: chosen, operationId: operationId() },
                      }),
                    );
                    reload();
                  });
                }}
              >
                {action.busy
                  ? "Preparing your workspace…"
                  : "Create my workspace"}{" "}
                <ArrowRight size={17} />
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function Home() {
  const { boot, reload } = useWorkspace();
  const role = boot.roles.find((r) => r.id === boot.activeRoleId);
  const resource = useResource(`ideas-${role?.id}`, (signal) =>
    role
      ? unwrap(
          api.GET("/api/roles/{roleId}/ideas", {
            params: { path: { roleId: role.id } },
            signal,
          }),
        )
      : Promise.resolve([]),
  );
  const action = useAction();
  const [editing, setEditing] = useState(false);
  const [editor, setEditor] = useState<Schema["Idea"]>();
  const [counts, setCounts] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!role)
    return (
      <Empty
        title="Choose your direction"
        action={<TextLink to="/roles">Create or select a role</TextLink>}
      >
        Select a target role to start your preparation.
      </Empty>
    );
  async function generate() {
    if (!role) return;
    setConfirm(false);
    await action.run(async () => {
      await unwrap(
        api.POST("/api/roles/{roleId}/ideas/generate", {
          params: { path: { roleId: role.id } },
          body: { operationId: operationId() },
        }),
      );
      resource.reload();
    });
  }
  return (
    <>
      <PageHeading
        eyebrow="YOUR PREPARATION"
        title="Your interview preparation."
        description="A focused workspace for the role you want next."
        actions={
          <>
            <RoleSwitcher disabled={action.busy} />
            <AgentSwitcher disabled={action.busy} />
          </>
        }
      />
      <section className="role-banner">
        <div className="role-banner-icon">
          <Command size={27} />
        </div>
        <div>
          <span className="eyebrow">YOUR TARGET ROLE</span>
          <h2>{role.name}</h2>
          <p>
            {role.targetLevel} <span className="middle-dot">·</span>{" "}
            {role.focusDescription || "Your own focused preparation plan."}
          </p>
        </div>
        <IconButton unstyled asChild>
          <Link
            className="role-switch"
            to="/roles"
            aria-label="Change target role"
          >
            <ArrowUpRight size={21} />
          </Link>
        </IconButton>
      </section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR NEXT GOOD QUESTION STARTS HERE</p>
          <h2>
            Preparation ideas{" "}
            <span className="count-badge">{resource.data?.length ?? "—"}</span>
          </h2>
        </div>
        <div className="toolbar">
          <ChakraButton
            unstyled
            className={`quiet-button ${editing ? "selected" : ""}`}
            onClick={() => setEditing((v) => !v)}
            disabled={!resource.data?.length || action.busy}
          >
            <Pencil size={16} />
            {editing ? "Done editing" : "Edit ideas"}
          </ChakraButton>
          <ChakraButton
            unstyled
            className="quiet-button"
            onClick={() => setCounts(true)}
            disabled={action.busy}
          >
            <SlidersHorizontal size={16} />
            Counts
          </ChakraButton>
          <Button
            disabled={action.busy}
            onClick={() =>
              resource.data?.length ? setConfirm(true) : void generate()
            }
          >
            <RefreshCw className={action.busy ? "spin" : ""} size={15} />
            {action.busy
              ? "Generating…"
              : resource.data?.length
                ? "Regenerate ideas"
                : "Generate ideas"}
          </Button>
        </div>
      </div>
      <ErrorMessage message={action.error} />
      {action.busy && (
        <div className="inline-status" role="status">
          <Sparkles size={18} />
          Preparing {role.ideaCount} ideas for your role. Your saved content
          stays safe until the new set is ready.
        </div>
      )}
      {resource.error ? (
        <>
          <ErrorMessage message={resource.error} />
          <Button secondary onClick={resource.reload}>
            Retry
          </Button>
        </>
      ) : resource.loading ? (
        <Loading label="Loading your ideas…" />
      ) : !resource.data?.length ? (
        <Empty
          title="A fresh page for your next role"
          action={
            <Button disabled={action.busy} onClick={() => void generate()}>
              <Sparkles size={16} />
              Generate {role.ideaCount} ideas
            </Button>
          }
        >
          Generate a focused set of interview topics based on your role, level,
          and interests.
        </Empty>
      ) : (
        <div className="ideas-grid">
          {resource.data.map((idea, index) => (
            <article className="idea-card" key={idea.id}>
              <div className="idea-card-top">
                <span className="idea-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span
                  className={`status ${idea.status === "notStarted" ? "" : "blue"}`}
                >
                  {statusLabel(idea.status)}
                </span>
              </div>
              <Link className="idea-main" to={`/ideas/${idea.id}`}>
                <h3>{idea.title}</h3>
                <p>
                  {idea.summary ||
                    "Open this idea to explore interview questions."}
                </p>
              </Link>
              <div className="idea-card-bottom">
                <span>
                  <i className="score-dot" />
                  Importance {idea.importance}
                  <span className="meta-separator">/</span>Difficulty{" "}
                  {idea.difficulty}
                </span>
                {editing ? (
                  <ChakraButton
                    unstyled
                    className="icon-button"
                    aria-label={`Edit ${idea.title}`}
                    onClick={() => setEditor(idea)}
                  >
                    <Pencil size={17} />
                  </ChakraButton>
                ) : (
                  <IconButton unstyled asChild>
                    <Link
                      className="circle-link"
                      aria-label={`Open ${idea.title}`}
                      to={`/ideas/${idea.id}`}
                    >
                      <ArrowUpRight size={18} />
                    </Link>
                  </IconButton>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="study-note">
        <Lightbulb size={18} />
        <p>
          Start with a topic that catches your attention. Questions and
          reference answers are generated when you ask for them.
        </p>
      </div>
      {counts && (
        <CountsDialog
          role={role}
          onClose={() => setCounts(false)}
          onSaved={() => {
            setCounts(false);
            reload();
          }}
        />
      )}{" "}
      {editor && (
        <Editor
          idea={editor}
          onClose={() => setEditor(undefined)}
          onSaved={() => {
            setEditor(undefined);
            resource.reload();
          }}
        />
      )}{" "}
      {confirm && (
        <ConfirmationDialog
          title="Replace preparation ideas?"
          onClose={() => setConfirm(false)}
          onConfirm={() => void generate()}
          busy={action.busy}
          cancelLabel="Keep current ideas"
          confirmLabel={`Replace with ${role.ideaCount} ideas`}
          description={
            <>
              This will replace all ideas for <strong>{role.name}</strong>,
              including their saved questions and answers. Other roles stay
              unchanged.
              <br />
              Your current content is kept if generation fails.
            </>
          }
        />
      )}
    </>
  );
}
function CountsDialog({
  role,
  onClose,
  onSaved,
}: {
  role: Schema["Role"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [ideaCount, setIdeas] = useState(role.ideaCount),
    [questionCount, setQuestions] = useState(role.questionCountPerIdea);
  const action = useAction();
  return (
    <FormDialog
      title="Preparation counts"
      description="Choose how much to generate next. Saved content is unchanged."
      onClose={onClose}
      busy={action.busy}
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(async () => {
          await unwrap(
            api.PATCH("/api/roles/{roleId}/counts", {
              params: { path: { roleId: role.id } },
              body: { ideaCount, questionCountPerIdea: questionCount },
            }),
          );
          onSaved();
        });
      }}
      footer={
        <>
          <Button secondary onClick={onClose} disabled={action.busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={action.busy}>
            {action.busy ? "Saving…" : "Save counts"}
          </Button>
        </>
      }
    >
      <Fieldset.Root disabled={action.busy}>
        <div className="count-grid">
          <CountInput
            label="Idea count"
            value={ideaCount}
            onChange={setIdeas}
            max={20}
          />
          <CountInput
            label="Questions per idea"
            value={questionCount}
            onChange={setQuestions}
            max={10}
          />
        </div>
        <ErrorMessage message={action.error} />
      </Fieldset.Root>
    </FormDialog>
  );
}
function Editor({
  idea,
  onClose,
  onSaved,
}: {
  idea: Schema["Idea"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(idea.title),
    [summary, setSummary] = useState(idea.summary);
  const action = useAction();
  return (
    <FormDialog
      title="Edit preparation idea"
      description="Existing questions and answers will stay as they are."
      onClose={onClose}
      busy={action.busy}
      onSubmit={(e) => {
        e.preventDefault();
        void action.run(async () => {
          await unwrap(
            api.PATCH("/api/ideas/{ideaId}", {
              params: { path: { ideaId: idea.id } },
              body: { title, summary },
            }),
          );
          onSaved();
        });
      }}
      footer={
        <>
          <Button secondary onClick={onClose} disabled={action.busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={action.busy || !title.trim()}>
            {action.busy ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <Fieldset.Root disabled={action.busy}>
        <Field.Root>
          <Field.Label>Title</Field.Label>
          <Input
            data-autofocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Summary</Field.Label>
          <Textarea
            rows={5}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </Field.Root>
        <ErrorMessage message={action.error} />
      </Fieldset.Root>
    </FormDialog>
  );
}
export function Roles({ create = false }: { create?: boolean }) {
  const { boot, reload } = useWorkspace();
  const action = useAction();
  const navigate = useNavigate();
  return (
    <>
      <TextLink to="/home">Back to preparation</TextLink>
      <PageHeading
        eyebrow="YOUR DIRECTIONS"
        title="Roles you're getting ready for."
        description="Each role has its own ideas, questions, and reference answers."
        actions={
          <ButtonLink to="/roles/new">
            <Plus size={17} />
            Create role
          </ButtonLink>
        }
      />
      <ErrorMessage message={action.error} />
      <div className="role-list">
        {boot.roles.map((r) => (
          <ChakraButton
            unstyled
            className={`role-option ${r.isActive ? "selected" : ""}`}
            key={r.id}
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await unwrap(
                  api.POST("/api/roles/{roleId}/activate", {
                    params: { path: { roleId: r.id } },
                  }),
                );
                reload();
                navigate("/home");
              })
            }
          >
            <span className="role-initial">{r.name[0]}</span>
            <span>
              <strong>{r.name}</strong>
              <small>
                {r.targetLevel} · {r.ideaCount} ideas · {r.questionCountPerIdea}{" "}
                questions per idea
              </small>
              {r.focusDescription && <p>{r.focusDescription}</p>}
            </span>
            {r.isActive ? (
              <span className="status blue">
                <Check size={13} />
                Active
              </span>
            ) : (
              <ArrowRight size={18} />
            )}
          </ChakraButton>
        ))}
      </div>
      {create && (
        <CreateRole
          onClose={() => navigate("/roles")}
          onSaved={() => {
            reload();
            navigate("/roles");
          }}
        />
      )}
    </>
  );
}
function CreateRole({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Schema["RoleDraft"]>({
    name: "",
    targetLevel: "",
    focusDescription: "",
    ideaCount: 5,
    questionCountPerIdea: 3,
  });
  const action = useAction();
  const change = <K extends keyof Schema["RoleDraft"]>(
    key: K,
    value: Schema["RoleDraft"][K],
  ) => setDraft((v) => ({ ...v, [key]: value }));
  function submit(e: FormEvent) {
    e.preventDefault();
    void action.run(async () => {
      await unwrap(api.POST("/api/roles", { body: draft }));
      onSaved();
    });
  }
  return (
    <FormDialog
      title="Create a target role"
      description="Give your next chapter a direction."
      onClose={onClose}
      busy={action.busy}
      onSubmit={submit}
      footer={
        <>
          <Button secondary onClick={onClose} disabled={action.busy}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              action.busy || !draft.name.trim() || !draft.targetLevel.trim()
            }
          >
            {action.busy ? "Creating…" : "Create role"}
          </Button>
        </>
      }
    >
      <Fieldset.Root disabled={action.busy}>
        <Field.Root>
          <Field.Label>Role name</Field.Label>
          <Input
            data-autofocus
            required
            placeholder="e.g. Product Designer"
            value={draft.name}
            onChange={(e) => change("name", e.target.value)}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Target level</Field.Label>
          <Input
            required
            placeholder="e.g. Senior, Staff, Lead"
            value={draft.targetLevel}
            onChange={(e) => change("targetLevel", e.target.value)}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>
            Focus description <span className="optional">optional</span>
          </Field.Label>
          <Textarea
            rows={3}
            placeholder="What would you like to focus on?"
            value={draft.focusDescription}
            onChange={(e) => change("focusDescription", e.target.value)}
          />
        </Field.Root>
        <div className="count-grid">
          <CountInput
            label="Idea count"
            value={draft.ideaCount}
            max={20}
            onChange={(n) => change("ideaCount", n)}
          />
          <CountInput
            label="Questions per idea"
            value={draft.questionCountPerIdea}
            max={10}
            onChange={(n) => change("questionCountPerIdea", n)}
          />
        </div>
        <small>
          After creating, select the role to make it active. Ideas are generated
          separately.
        </small>
        <ErrorMessage message={action.error} />
      </Fieldset.Root>
    </FormDialog>
  );
}
export function IdeaPage() {
  const { ideaId = "" } = useParams();
  const resource = useResource(ideaId, (signal) =>
    unwrap(
      api.GET("/api/ideas/{ideaId}", { params: { path: { ideaId } }, signal }),
    ),
  );
  const action = useAction();
  const [confirm, setConfirm] = useState(false);
  const [retryMode, setRetryMode] = useState<"initial" | "replace">("initial");
  const d = resource.data;
  async function generate(mode: "initial" | "replace") {
    setConfirm(false);
    setRetryMode(mode);
    await action.run(async () => {
      await unwrap(
        api.POST("/api/ideas/{ideaId}/questions/generate", {
          params: { path: { ideaId } },
          body: { operationId: operationId(), mode },
        }),
      );
      resource.reload();
    });
  }
  if (resource.loading) return <Loading label="Opening this idea…" />;
  if (!d)
    return (
      <>
        <TextLink to="/home">Back to preparation</TextLink>
        <ErrorMessage message={resource.error} />
        <Button onClick={resource.reload}>Retry loading</Button>
      </>
    );
  return (
    <>
      <Link className="back-link" to="/home">
        <ArrowLeft size={16} />
        All preparation ideas
      </Link>
      <PageHeading
        eyebrow={d.role.name}
        title={d.idea.title}
        description={d.idea.summary}
      />
      <div className="metadata">
        <span className="status">{statusLabel(d.idea.status)}</span>
        <span>Importance {d.idea.importance} / 5</span>
        <span>Difficulty {d.idea.difficulty} / 5</span>
      </div>
      <div className="section-heading">
        <div>
          <p className="eyebrow">GO A LITTLE DEEPER</p>
          <h2>
            Interview questions{" "}
            <span className="count-badge">{d.questions.length}</span>
          </h2>
        </div>
        {d.questions.length > 0 && (
          <Button
            secondary
            disabled={action.busy}
            onClick={() => setConfirm(true)}
          >
            <RefreshCw size={16} />
            Regenerate questions
          </Button>
        )}
      </div>
      <ErrorMessage message={action.error} />
      {action.error && (
        <Button
          secondary
          disabled={action.busy}
          onClick={() => void generate(retryMode)}
        >
          Retry {retryMode === "replace" ? "replacement" : "generation"}
        </Button>
      )}
      {action.busy && (
        <Loading
          label={`Generating ${d.role.questionCountPerIdea} questions…`}
        />
      )}{" "}
      {!d.questions.length ? (
        <Empty
          title="Turn this idea into a conversation"
          action={
            <Button
              disabled={action.busy}
              onClick={() => void generate("initial")}
            >
              <Sparkles size={17} />
              Generate {d.role.questionCountPerIdea} questions
            </Button>
          }
        >
          Create interview questions to explore this topic. Reference answers
          are generated individually, when you need them.
        </Empty>
      ) : (
        <div className="question-list">
          {d.questions.map((q, i) => (
            <Link
              className="question-row"
              key={q.id}
              to={`/ideas/${ideaId}/questions/${q.id}`}
            >
              <span className="idea-number">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3>{q.question}</h3>
                <span className={q.answer ? "reference-ready" : "muted"}>
                  {q.answer ? <Check size={13} /> : <Circle size={11} />}{" "}
                  {q.answer ? "Reference answer saved" : "Ready to explore"}
                </span>
              </div>
              <ArrowUpRight size={21} />
            </Link>
          ))}
        </div>
      )}
      {confirm && (
        <ConfirmationDialog
          title="Replace these questions?"
          onClose={() => setConfirm(false)}
          onConfirm={() => void generate("replace")}
          busy={action.busy}
          cancelLabel="Keep questions"
          confirmLabel="Replace questions"
          description={
            <>
              The current {d.questions.length} questions and their saved answers
              will be replaced. Other ideas stay unchanged.
            </>
          }
        />
      )}
    </>
  );
}
export function AnswerPage() {
  const { ideaId = "", questionId = "" } = useParams();
  const resource = useResource(`${ideaId}/${questionId}`, (signal) =>
    unwrap(
      api.GET("/api/ideas/{ideaId}/questions/{questionId}", {
        params: { path: { ideaId, questionId } },
        signal,
      }),
    ),
  );
  const action = useAction();
  const d = resource.data;
  if (resource.loading) return <Loading label="Opening this question…" />;
  if (!d)
    return (
      <>
        <TextLink to={`/ideas/${ideaId}`}>Back to questions</TextLink>
        <ErrorMessage message={resource.error} />
        <Button onClick={resource.reload}>Retry loading</Button>
      </>
    );
  return (
    <div className="answer-page">
      <Link className="back-link" to={`/ideas/${ideaId}`}>
        <ArrowLeft size={16} />
        Back to questions
      </Link>
      <div className="sticky-question">
        <span className="eyebrow">THE QUESTION</span>
        <QuestionTitle key={questionId} question={d.question.question} />
      </div>
      <p className="question-context">
        {d.role.name}
        <span> / </span>
        {d.idea.title}
      </p>
      <ErrorMessage message={action.error} onDismiss={action.clear} />
      {d.question.answer ? (
        <section className="answer-paper">
          <div className="answer-label">
            <Sparkles size={16} />
            REFERENCE ANSWER
            <span>
              <Check size={13} />
              Saved
            </span>
          </div>
          <div className="markdown">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {d.question.answer}
            </ReactMarkdown>
          </div>
          <p className="answer-footnote">
            A reference to learn from, not a measure of your proficiency.
          </p>
        </section>
      ) : action.busy ? (
        <Loading label="Generating a thoughtful reference answer…" />
      ) : (
        <Empty
          title="A useful starting point for your answer"
          action={
            <Button
              onClick={() =>
                void action.run(async () => {
                  await unwrap(
                    api.POST(
                      "/api/ideas/{ideaId}/questions/{questionId}/answer",
                      {
                        params: { path: { ideaId, questionId } },
                        body: { operationId: operationId() },
                      },
                    ),
                  );
                  resource.reload();
                })
              }
            >
              <Sparkles size={17} />
              Generate answer
            </Button>
          }
        >
          Generate a structured reference answer in Cantonese. It will be saved
          here for your next visit.
        </Empty>
      )}
    </div>
  );
}
