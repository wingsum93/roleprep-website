import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ChakraProvider } from "@chakra-ui/react";
import { chakraSystem } from "./theme/chakra";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  BookOpen,
  History as HistoryIcon,
  Settings as SettingsIcon,
  ArrowUpRight,
  Command,
  Sparkles,
} from "lucide-react";
import { api, unwrap } from "./api/client";
import { useResource } from "./hooks";
import { Workspace } from "./hooks/workspace";
import { Loading, ErrorMessage, Button } from "./components/ui";
import {
  Onboarding,
  Home,
  Roles,
  IdeaPage,
  AnswerPage,
} from "./features/study/pages";
import {
  Settings,
  Providers,
  ModelPicker,
  HistoryPage,
} from "./features/settings/pages";
import "./styles.css";

function syncBrowserThemeColor() {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta)
    meta.content = getComputedStyle(document.documentElement).accentColor;
}

function App() {
  const resource = useResource("bootstrap", (signal) =>
    unwrap(api.GET("/api/bootstrap", { signal })),
  );
  const boot = resource.data;
  useEffect(() => {
    if (!boot) return;
    document.documentElement.dataset.theme = boot.settings.appearance;
    syncBrowserThemeColor();
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    preference.addEventListener("change", syncBrowserThemeColor);
    return () =>
      preference.removeEventListener("change", syncBrowserThemeColor);
  }, [boot]);
  if (resource.error)
    return (
      <div className="startup">
        <h1>Let's get you back.</h1>
        <ErrorMessage message={resource.error} />
        <Button onClick={resource.reload}>Try again</Button>
      </div>
    );
  if (!boot) return <Loading />;
  return (
    <Workspace.Provider value={{ boot, reload: resource.reload }}>
      <Routes>
        <Route
          path="/onboarding"
          element={
            boot.roles.length ? <Navigate to="/home" replace /> : <Onboarding />
          }
        />
        <Route
          element={
            boot.roles.length ? (
              <Shell />
            ) : (
              <Navigate to="/onboarding" replace />
            )
          }
        >
          <Route path="/home" element={<Home />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/roles/new" element={<Roles create />} />
          <Route path="/ideas/:ideaId" element={<IdeaPage />} />
          <Route
            path="/ideas/:ideaId/questions/:questionId"
            element={<AnswerPage />}
          />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/providers" element={<Providers />} />
          <Route path="/settings/models/:slot" element={<ModelPicker />} />
          <Route path="/settings/voice" element={<ModelPicker voice />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
    </Workspace.Provider>
  );
}
function Shell() {
  const location = useLocation();
  const { boot } = React.useContext(Workspace)!;
  const activeAgent = boot.settings.activeAgent;
  const selection = boot.settings.agents.find((a) => a.slot === activeAgent);
  const provider = boot.providers.find(
    (p) => p.id === selection?.providerId && p.hasApiKey,
  );
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand" to="/home">
          <span className="brand-icon">
            <Command size={22} />
          </span>
          RolePrep<span className="brand-dot">.</span>
        </NavLink>
        <p className="sidebar-caption">A LITTLE MORE READY</p>
        <nav aria-label="Main navigation">
          {[
            ["/home", "Preparation", BookOpen],
            ["/history", "Activity", HistoryIcon],
            ["/settings", "Settings", SettingsIcon],
          ].map(([path, label, Icon]) => {
            const I = Icon as typeof BookOpen;
            return (
              <NavLink
                key={String(path)}
                to={String(path)}
                className={({ isActive }) =>
                  isActive ? "nav-item active" : "nav-item"
                }
              >
                <I size={19} />
                {String(label)}
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="quiet-card">
            <Sparkles size={19} />
            <p>
              Your next good answer
              <br />
              starts with a good question.
            </p>
          </div>
          <NavLink
            className="connection"
            to={`/settings/models/${activeAgent}`}
          >
            <span className={`connection-dot ${provider ? "linked" : ""}`} />
            <span>
              <strong>
                {provider ? provider.displayName : "Connect your AI"}
              </strong>
              <small>
                {provider
                  ? `${activeAgent.replace("agent", "Agent ")} connected`
                  : "Choose a provider to begin"}
              </small>
            </span>
            <ArrowUpRight size={16} />
          </NavLink>
          <div className="local-label">
            PRIVATE WORKSPACE <span>v{boot.version}</span>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span>
            Workspace <span className="slash">/</span>{" "}
            <strong>
              {location.pathname.startsWith("/settings")
                ? "Settings"
                : location.pathname === "/history"
                  ? "Activity"
                  : "Preparation"}
            </strong>
          </span>
          <span className="workspace-owner">
            <span className="connection-dot linked" />
            Local workspace<span className="avatar">RP</span>
          </span>
        </header>
        {boot.demo && (
          <div className="demo-banner">
            Demonstration mode · AI responses are simulated. Use{" "}
            <code>demo-key</code> to test configuration.
          </div>
        )}
        <main>
          <Outlet />
        </main>
        <footer className="page-footer">
          <span>Thoughtful preparation. One topic at a time.</span>
          <span>RolePrep</span>
        </footer>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ChakraProvider value={chakraSystem}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ChakraProvider>
  </React.StrictMode>,
);
