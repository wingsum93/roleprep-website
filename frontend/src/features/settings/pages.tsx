import {
  Button as ChakraButton,
  Field,
  Fieldset,
  Input,
  RadioGroup,
  InputGroup,
  chakra,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Mail,
  Moon,
  Monitor,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import { api, unwrap, type Schema } from "../../api/client";
import { useWorkspace } from "../../hooks/workspace";
import { useAction, useResource } from "../../hooks";
import {
  Button,
  ButtonLink,
  Empty,
  ErrorMessage,
  Loading,
  PageHeading,
} from "../../components/ui";
import { matches, relativeDay } from "../../components/format";

function modelName(
  providers: Schema["Provider"][],
  providerId?: string,
  modelId?: string,
  voice = false,
) {
  const p = providers.find((p) => p.id === providerId);
  const model = (voice ? p?.voiceModels : p?.models)?.find(
    (m) => m.id === modelId,
  );
  return {
    provider: p,
    name: model?.displayName ?? modelId ?? "Not selected",
    linked: !!p?.hasApiKey && !!model,
  };
}
export function Settings() {
  const { boot, reload } = useWorkspace();
  const action = useAction();
  const voice = modelName(
    boot.providers,
    boot.settings.voice.providerId,
    boot.settings.voice.modelId,
    true,
  );
  return (
    <>
      <PageHeading
        eyebrow="MAKE IT YOURS"
        title="Your workspace, your way."
        description="Choose the tools behind your preparation."
      />
      <div className="settings-layout">
        <div>
          <section className="settings-section">
            <h2>AI configuration</h2>
            <p>
              {boot.settings.activeAgent.replace("agent", "Agent ")} powers all
              ideas, questions, and reference answers.
            </p>
            <div className="settings-card">
              {boot.settings.agents.map((s) => {
                const model = modelName(
                  boot.providers,
                  s.providerId,
                  s.modelId,
                );
                return (
                  <Link
                    className="settings-row"
                    key={s.slot}
                    to={`/settings/models/${s.slot}`}
                  >
                    <span className="setting-icon">
                      <Sparkles size={19} />
                    </span>
                    <div>
                      <strong>{s.slot.replace("agent", "Agent ")}</strong>
                      <small>
                        {s.slot === boot.settings.activeAgent
                          ? "Used for all generation"
                          : "Saved configuration · switch from Preparation"}
                      </small>
                    </div>
                    <div className="setting-value">
                      <strong>
                        {model.linked ? model.name : "Choose a model"}
                      </strong>
                      <small>
                        {model.linked
                          ? model.provider?.displayName
                          : "Configuration required"}
                      </small>
                    </div>
                    <ChevronRight size={17} />
                  </Link>
                );
              })}
              <Link className="settings-row" to="/settings/voice">
                <span className="setting-icon">
                  <Volume2 size={19} />
                </span>
                <div>
                  <strong>Voice model</strong>
                  <small>
                    Configuration only · no recording or transcription
                  </small>
                </div>
                <div className="setting-value">
                  <strong>
                    {voice.linked ? voice.name : "Choose a voice model"}
                  </strong>
                  <small>
                    {voice.provider?.displayName || "Not connected"}
                  </small>
                </div>
                <ChevronRight size={17} />
              </Link>
            </div>
            <Link className="manage-link" to="/settings/providers">
              <KeyRound size={16} />
              Manage provider connections <ArrowRight size={15} />
            </Link>
          </section>
          <section className="settings-section">
            <h2>Appearance</h2>
            <p>Make a little space for your preferred way to focus.</p>
            <ErrorMessage message={action.error} />
            <div className="theme-options" role="group" aria-label="Appearance">
              {(["system", "light", "dark"] as const).map((theme) => {
                const Icon =
                  theme === "system" ? Monitor : theme === "light" ? Sun : Moon;
                return (
                  <ChakraButton
                    unstyled
                    key={theme}
                    disabled={action.busy}
                    aria-pressed={boot.settings.appearance === theme}
                    className={
                      boot.settings.appearance === theme ? "selected" : ""
                    }
                    onClick={() =>
                      void action.run(async () => {
                        await unwrap(
                          api.PATCH("/api/settings", {
                            body: { appearance: theme },
                          }),
                        );
                        reload();
                      })
                    }
                  >
                    <Icon size={21} />
                    <span>
                      {theme.charAt(0).toUpperCase() + theme.slice(1)}
                    </span>
                    {boot.settings.appearance === theme && <Check size={15} />}
                  </ChakraButton>
                );
              })}
            </div>
          </section>
          <section className="settings-section">
            <h2>A little help</h2>
            <div className="settings-card">
              <a
                className="settings-row"
                href="mailto:wingsum.developer@gmail.com"
              >
                <span className="setting-icon">
                  <Mail size={18} />
                </span>
                <div>
                  <strong>Contact us</strong>
                  <small>Questions, ideas, or feedback</small>
                </div>
                <ArrowRight size={17} />
              </a>
              <div className="settings-row">
                <div>
                  <strong>RolePrep for web</strong>
                  <small>A personal interview preparation workspace.</small>
                </div>
                <span className="setting-value">Version {boot.version}</span>
              </div>
            </div>
          </section>
        </div>
        <aside className="settings-aside">
          <ShieldCheck size={25} />
          <h3>Your keys stay private.</h3>
          <p>
            Provider keys are encrypted on this server. They are never returned
            to your browser after saving.
          </p>
          <hr />
          <p>
            Bring your own provider. Choose your model. Generate only when
            you're ready.
          </p>
        </aside>
      </div>
    </>
  );
}
export function Providers() {
  const { boot, reload } = useWorkspace();
  const action = useAction();
  const [selected, setSelected] = useState("openRouter");
  const [domain, setDomain] = useState("");
  const [key, setKey] = useState("");
  const [notice, setNotice] = useState("");
  const voiceOnly =
    new URLSearchParams(window.location.search).get("voice") === "true";
  const providers = boot.providers.filter(
    (p) => !voiceOnly || p.voiceModels.length > 0,
  );
  const p = providers.find((p) => p.type === selected) ?? providers[0];
  useEffect(() => {
    setDomain(p?.domain ?? "");
    setKey("");
  }, [p?.id, p?.domain, p?.hasApiKey]);
  if (!p)
    return (
      <Empty title="No supported provider">
        No provider is available in this configuration.
      </Empty>
    );
  const provider = p;
  return (
    <>
      <Link
        className="back-link"
        to={voiceOnly ? "/settings/voice" : "/settings"}
      >
        <ArrowLeft size={16} />
        Back to {voiceOnly ? "voice models" : "Settings"}
      </Link>
      <PageHeading
        eyebrow="YOUR AI CONNECTIONS"
        title={voiceOnly ? "Voice providers" : "Model providers"}
        description="Connect a provider you trust. Your key, your choice."
      />
      <div
        className="provider-tiles"
        role="group"
        aria-label="Provider choices"
      >
        {providers.map((v) => (
          <ChakraButton
            unstyled
            key={v.id}
            disabled={action.busy}
            className={`provider-tile ${p.id === v.id ? "selected" : ""}`}
            aria-pressed={p.id === v.id}
            onClick={() => {
              setSelected(v.type);
              action.clear();
              setNotice("");
            }}
          >
            <span className={`provider-logo ${v.type}`}>
              {v.displayName === "OpenRouter" ? "↗" : v.displayName.slice(0, 1)}
            </span>
            <strong>{v.displayName}</strong>
            <small>
              <span
                className={`connection-dot ${v.hasApiKey ? "linked" : ""}`}
              />
              {v.hasApiKey ? "Key linked" : "Not connected"}
            </small>
          </ChakraButton>
        ))}
      </div>
      <section className="provider-detail">
        <div className="provider-detail-head">
          <span className={`provider-logo ${p.type}`}>
            {p.displayName.slice(0, 1)}
          </span>
          <div>
            <h2>{p.displayName}</h2>
            <p>
              {voiceOnly ? p.voiceModels.length : p.models.length}{" "}
              {voiceOnly ? "voice" : "chat"} models in the catalog
            </p>
          </div>
          <span className={`status ${p.hasApiKey ? "green" : ""}`}>
            {p.hasApiKey ? "Key linked" : "No key"}
          </span>
        </div>
        {p.models.length === 0 && !voiceOnly && (
          <div className="inline-status">
            This provider has no supported chat models in the original catalog.
            It cannot be selected for generation.
          </div>
        )}
        <chakra.form
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              await unwrap(
                api.POST("/api/providers/verify", {
                  body: { type: provider.type, domain, apiKey: key },
                }),
              );
              setKey("");
              setNotice(
                "Provider verified and saved. Choose a model to use it.",
              );
              reload();
            });
          }}
        >
          <Fieldset.Root disabled={action.busy}>
            <Field.Root>
              <Field.Label>Endpoint domain</Field.Label>
              <Input
                readOnly={p.hasApiKey}
                required
                placeholder="api.openai.com"
                onChange={(e) => setDomain(e.target.value)}
                value={domain}
                autoCapitalize="none"
                autoCorrect="off"
              />
              <Field.HelperText>
                Use the domain only. Requests use HTTPS and provider-specific
                paths.
              </Field.HelperText>
            </Field.Root>
            <Field.Root>
              <Field.Label>API key</Field.Label>
              {p.hasApiKey ? (
                <Input
                  readOnly
                  value="••••••••••••••••••••••••"
                  aria-label="Stored API key is masked"
                />
              ) : (
                <Input
                  required
                  type="password"
                  aria-label="API key"
                  autoComplete="off"
                  placeholder={boot.demo ? "demo-key" : "Your provider API key"}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              )}
              <Field.HelperText>
                {p.hasApiKey
                  ? "Clear this key before connecting a replacement."
                  : "Verified before saving. Encrypted at rest."}
              </Field.HelperText>
            </Field.Root>
            <ErrorMessage message={action.error} />
            {notice && (
              <p className="success" role="status">
                <Check size={16} />
                {notice}
              </p>
            )}
            <div className="form-actions">
              {p.hasApiKey ? (
                <Button
                  secondary
                  onClick={() =>
                    void action.run(async () => {
                      await unwrap(
                        api.DELETE("/api/providers/{providerId}/key", {
                          params: { path: { providerId: provider.id } },
                        }),
                      );
                      setNotice(
                        "API key cleared. Provider details have been kept.",
                      );
                      reload();
                    })
                  }
                >
                  <X size={15} />
                  Clear API Key
                </Button>
              ) : (
                <Button type="submit" disabled={!domain.trim() || !key.trim()}>
                  <ShieldCheck size={17} />
                  {action.busy ? "Verifying…" : "Verify & Save Provider"}
                </Button>
              )}
            </div>
          </Fieldset.Root>
        </chakra.form>
      </section>
      <p className="footnote">
        Key verification checks the provider connection. Access to individual
        models depends on your provider account.
        {voiceOnly ? " This does not test audio transcription." : ""}
      </p>
    </>
  );
}
export function ModelPicker({ voice = false }: { voice?: boolean }) {
  const { slot = "agent1" } = useParams();
  const { boot, reload } = useWorkspace();
  const navigate = useNavigate();
  const action = useAction();
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const providers = boot.providers.filter(
    (p) => p.hasApiKey && (voice ? p.voiceModels : p.models).length > 0,
  );
  const saved = voice
    ? boot.settings.voice
    : boot.settings.agents.find((a) => a.slot === slot);
  function fallback() {
    const p = providers.find(
      (p) =>
        p.id === saved?.providerId &&
        (voice ? p.voiceModels : p.models).some((m) => m.id === saved?.modelId),
    );
    return p && saved
      ? { providerId: p.id, modelId: saved.modelId }
      : {
          providerId: providers[0]?.id ?? "",
          modelId:
            (voice ? providers[0]?.voiceModels : providers[0]?.models)?.[0]
              ?.id ?? "",
        };
  }
  const [selection, setSelection] = useState(fallback);
  useEffect(() => {
    setSelection(fallback());
  }, [slot, voice, JSON.stringify(boot.providers), JSON.stringify(saved)]);
  if (!voice && !["agent1", "agent2", "agent3"].includes(slot))
    return (
      <Empty
        title="Model slot not found"
        action={<Link to="/settings">Back to settings</Link>}
      >
        Choose one of the three saved model slots.
      </Empty>
    );
  const visible = providers
    .map((p) => ({
      ...p,
      visibleModels: (voice ? p.voiceModels : p.models).filter((m) =>
        matches(query, m.id),
      ),
    }))
    .filter((p) => p.visibleModels.length > 0);
  return (
    <>
      <Link className="back-link" to="/settings">
        <ArrowLeft size={16} />
        Back to Settings
      </Link>
      <PageHeading
        eyebrow="CHOOSE YOUR TOOLS"
        title={
          voice ? "Voice model" : `${slot.replace("agent", "Agent ")} model`
        }
        description={
          voice
            ? "Save a transcription preference. Recording and transcription are not connected."
            : slot === boot.settings.activeAgent
              ? "This model powers your ideas, questions, and reference answers."
              : "Save a model, then choose this agent with Switch agent on Preparation."
        }
        actions={
          <ButtonLink
            secondary
            to={`/settings/providers${voice ? "?voice=true" : ""}`}
          >
            <KeyRound size={16} />
            Manage providers
          </ButtonLink>
        }
      />
      <ErrorMessage message={action.error} />
      {!providers.length ? (
        <Empty
          title="First, connect a provider"
          action={
            <ButtonLink to={`/settings/providers${voice ? "?voice=true" : ""}`}>
              Connect a provider <ArrowRight size={16} />
            </ButtonLink>
          }
        >
          Your linked providers and supported models will appear here.
        </Empty>
      ) : (
        <>
          <InputGroup
            mb="22px"
            startElement={<Search size={18} />}
            endElement={<span>2+ characters</span>}
            startElementProps={{ color: "var(--muted)" }}
            endElementProps={{
              color: "var(--muted)",
              fontSize: "var(--font-size-10)",
            }}
          >
            <Input
              pe="110px"
              aria-label="Search model IDs"
              placeholder="Search model IDs…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </InputGroup>
          <RadioGroup.Root
            className="model-sections"
            aria-label={voice ? "Voice models" : "Chat models"}
            name="model"
            disabled={action.busy}
            value={JSON.stringify([selection.providerId, selection.modelId])}
            onValueChange={({ value }) => {
              if (!value) return;
              const [providerId, modelId] = JSON.parse(value) as [
                string,
                string,
              ];
              setSelection({ providerId, modelId });
            }}
          >
            {!visible.length && (
              <Empty title="No matching models">
                Try another model ID or shorten your search.
              </Empty>
            )}
            {visible.map((p) => (
              <section className="model-group" key={p.id}>
                <ChakraButton
                  unstyled
                  className="model-group-heading"
                  aria-expanded={!collapsed.has(p.id)}
                  onClick={() =>
                    setCollapsed((old) => {
                      const next = new Set(old);
                      next.has(p.id) ? next.delete(p.id) : next.add(p.id);
                      return next;
                    })
                  }
                >
                  <span className={`provider-logo small ${p.type}`}>
                    {p.displayName.slice(0, 1)}
                  </span>
                  <strong>{p.displayName}</strong>
                  <span>{p.visibleModels.length} models</span>
                  <ChevronDown
                    className={collapsed.has(p.id) ? "collapsed" : ""}
                    size={17}
                  />
                </ChakraButton>
                {!collapsed.has(p.id) && (
                  <Fieldset.Root
                    disabled={action.busy}
                    className="model-options"
                  >
                    <Fieldset.Legend className="sr-only">
                      {p.displayName} models
                    </Fieldset.Legend>
                    {p.visibleModels.map((m) => (
                      <RadioGroup.Item
                        value={JSON.stringify([p.id, m.id])}
                        className={`model-option ${selection.providerId === p.id && selection.modelId === m.id ? "selected" : ""}`}
                        key={m.id}
                      >
                        <RadioGroup.ItemHiddenInput />
                        <RadioGroup.ItemText as="span">
                          <strong>{m.displayName}</strong>
                          <code>{m.id}</code>
                        </RadioGroup.ItemText>
                        <RadioGroup.ItemIndicator className="radio-mark" />
                      </RadioGroup.Item>
                    ))}
                  </Fieldset.Root>
                )}
              </section>
            ))}
          </RadioGroup.Root>
          <div className="save-bar">
            <span>Selections are saved only when you choose Save.</span>
            <Button
              secondary
              disabled={action.busy}
              onClick={() => navigate("/settings")}
            >
              Cancel
            </Button>
            <Button
              disabled={action.busy || !selection.modelId}
              onClick={() =>
                void action.run(async () => {
                  await unwrap(
                    api.PATCH("/api/settings", {
                      body: voice
                        ? { voice: selection }
                        : { selection: { ...selection, slot } },
                    }),
                  );
                  reload();
                  navigate("/settings");
                })
              }
            >
              {action.busy ? "Saving…" : "Save selection"}
              <Check size={16} />
            </Button>
          </div>
        </>
      )}
    </>
  );
}
export function HistoryPage() {
  const resource = useResource("events", (signal) =>
    unwrap(api.GET("/api/events", { signal })),
  );
  const groups = new Map<string, Schema["Event"][]>();
  for (const e of resource.data ?? []) {
    const title = relativeDay(e.createdAt);
    groups.set(title, [...(groups.get(title) ?? []), e]);
  }
  return (
    <>
      <PageHeading
        eyebrow="A RECORD OF YOUR PREPARATION"
        title="Every small step, kept."
        description="Your AI generation activity, with the details that matter."
        actions={
          <Button secondary onClick={resource.reload}>
            <ArrowRight size={16} />
            Refresh activity
          </Button>
        }
      />
      {resource.loading ? (
        <Loading label="Loading activity…" />
      ) : resource.error ? (
        <ErrorMessage message={resource.error} />
      ) : !resource.data?.length ? (
        <Empty
          title="Your preparation starts here"
          action={
            <ButtonLink to="/home">
              Explore your ideas <ArrowRight size={16} />
            </ButtonLink>
          }
        >
          When you generate ideas, questions, or reference answers, the activity
          appears here.
        </Empty>
      ) : (
        [...groups].map(([title, events]) => (
          <section className="history-group" key={title}>
            <h2>
              {title}
              <span>
                {events.length}{" "}
                {events.length === 1 ? "activity" : "activities"}
              </span>
            </h2>
            {events.map((e) => (
              <article className="event-row" key={e.id}>
                <span className={`event-icon ${e.status}`}>
                  <Sparkles size={18} />
                </span>
                <div>
                  <h3>
                    {{
                      generateIdeas: "Generated preparation ideas",
                      generateQuestions: "Generated interview questions",
                      generateAnswer: "Generated a reference answer",
                    }[e.operation] ?? e.operation}
                  </h3>
                  <p>
                    {e.providerName} <span>·</span>{" "}
                    {e.modelName || "Unknown model"}
                  </p>
                  {e.status === "failure" && (
                    <p className="event-error">{e.errorMessage}</p>
                  )}
                  {e.usage &&
                    (e.usage.inputTokens !== undefined ||
                      e.usage.outputTokens !== undefined) && (
                      <small>
                        Input {e.usage.inputTokens ?? "—"} <span> / </span>{" "}
                        Output {e.usage.outputTokens ?? "—"} tokens
                      </small>
                    )}
                </div>
                <div className="event-meta">
                  <span
                    className={`status ${e.status === "success" ? "green" : "red"}`}
                  >
                    {e.status === "success" ? "Success" : "Failed"}
                  </span>
                  <time dateTime={e.createdAt}>
                    {new Date(e.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
              </article>
            ))}
          </section>
        ))
      )}
    </>
  );
}
