package app

import (
	"context"
	"encoding/json"
	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers/legacy"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	contract "roleprep/api"
	"roleprep/internal/api"
	"roleprep/internal/tools"
	"strings"
)

type Server struct{ Service *Service }

var _ api.ServerInterface = (*Server)(nil)

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func (h *Server) serve(w http.ResponseWriter, r *http.Request, name string, ids map[string]string) {
	var body []byte
	var err error
	if r.Body != nil {
		body, err = io.ReadAll(io.LimitReader(r.Body, 65537))
		if err != nil || len(body) > 65536 {
			writeJSON(w, 400, api.Error{Code: "INVALID_REQUEST", Message: "Request is too large or unreadable."})
			return
		}
	}
	value, err := h.Service.Execute(r.Context(), name, ids, body)
	if err != nil {
		v, status := tools.ErrorValue(err)
		writeJSON(w, status, v)
		return
	}
	writeJSON(w, 200, value)
}
func (h *Server) GetBootstrap(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "getBootstrap", map[string]string{})
}
func (h *Server) ListPresets(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "listPresets", map[string]string{})
}
func (h *Server) Onboard(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "onboard", map[string]string{})
}
func (h *Server) ListRoles(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "listRoles", map[string]string{})
}
func (h *Server) CreateRole(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "createRole", map[string]string{})
}
func (h *Server) ActivateRole(w http.ResponseWriter, r *http.Request, roleId string) {
	h.serve(w, r, "activateRole", map[string]string{"roleId": roleId})
}
func (h *Server) UpdateCounts(w http.ResponseWriter, r *http.Request, roleId string) {
	h.serve(w, r, "updateCounts", map[string]string{"roleId": roleId})
}
func (h *Server) ListIdeas(w http.ResponseWriter, r *http.Request, roleId string) {
	h.serve(w, r, "listIdeas", map[string]string{"roleId": roleId})
}
func (h *Server) GenerateIdeas(w http.ResponseWriter, r *http.Request, roleId string) {
	h.serve(w, r, "generateIdeas", map[string]string{"roleId": roleId})
}
func (h *Server) GetIdea(w http.ResponseWriter, r *http.Request, ideaId string) {
	h.serve(w, r, "getIdea", map[string]string{"ideaId": ideaId})
}
func (h *Server) EditIdea(w http.ResponseWriter, r *http.Request, ideaId string) {
	h.serve(w, r, "editIdea", map[string]string{"ideaId": ideaId})
}
func (h *Server) GenerateQuestions(w http.ResponseWriter, r *http.Request, ideaId string) {
	h.serve(w, r, "generateQuestions", map[string]string{"ideaId": ideaId})
}
func (h *Server) GetQuestion(w http.ResponseWriter, r *http.Request, ideaId string, questionId string) {
	h.serve(w, r, "getQuestion", map[string]string{"ideaId": ideaId, "questionId": questionId})
}
func (h *Server) GenerateAnswer(w http.ResponseWriter, r *http.Request, ideaId string, questionId string) {
	h.serve(w, r, "generateAnswer", map[string]string{"ideaId": ideaId, "questionId": questionId})
}
func (h *Server) ListProviders(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "listProviders", map[string]string{})
}
func (h *Server) VerifyProvider(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "verifyProvider", map[string]string{})
}
func (h *Server) ClearKey(w http.ResponseWriter, r *http.Request, providerId string) {
	h.serve(w, r, "clearKey", map[string]string{"providerId": providerId})
}
func (h *Server) GetSettings(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "getSettings", map[string]string{})
}
func (h *Server) PatchSettings(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "patchSettings", map[string]string{})
}
func (h *Server) ListEvents(w http.ResponseWriter, r *http.Request) {
	h.serve(w, r, "listEvents", map[string]string{})
}

func Handler(service *Service) (http.Handler, error) {
	doc, err := openapi3.NewLoader().LoadFromData(contract.Spec)
	if err != nil {
		return nil, err
	}
	if err = doc.Validate(context.Background()); err != nil {
		return nil, err
	}
	router, err := legacy.NewRouter(doc)
	if err != nil {
		return nil, err
	}
	generated := api.Handler(&Server{service})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("Cache-Control", "no-store")
		host := r.Host
		if h, _, e := net.SplitHostPort(host); e == nil {
			host = h
		}
		if host != "127.0.0.1" && host != "localhost" && host != "::1" {
			writeJSON(w, 403, api.Error{Code: "INVALID_HOST", Message: "This private workspace accepts loopback hosts only."})
			return
		}
		if origin := r.Header.Get("Origin"); origin != "" {
			u, e := url.Parse(origin)
			if e != nil || u.Scheme != "http" || (u.Host != "127.0.0.1:5173" && u.Host != "localhost:5173" && u.Host != r.Host) {
				writeJSON(w, 403, api.Error{Code: "INVALID_ORIGIN", Message: "Request origin is not allowed."})
				return
			}
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			if r.Method != "GET" && r.Method != "DELETE" && r.ContentLength != 0 && !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
				writeJSON(w, 415, api.Error{Code: "INVALID_CONTENT_TYPE", Message: "Use application/json."})
				return
			}
			r.Body = http.MaxBytesReader(w, r.Body, 65536)
			route, params, e := router.FindRoute(r)
			if e != nil {
				writeJSON(w, 404, api.Error{Code: "NOT_FOUND", Message: "API endpoint not found."})
				return
			}
			if e = openapi3filter.ValidateRequest(r.Context(), &openapi3filter.RequestValidationInput{Request: r, PathParams: params, Route: route}); e != nil {
				writeJSON(w, 400, api.Error{Code: "INVALID_REQUEST", Message: "Check required request fields and their types."})
				return
			}
			generated.ServeHTTP(w, r)
			return
		}
		if r.URL.Path == "/openapi.json" {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write(contract.Spec)
			return
		}
		if r.Method != "GET" {
			http.NotFound(w, r)
			return
		}
		webDir := os.Getenv("ROLEPREP_WEB_DIR")
		if webDir == "" {
			webDir = "../frontend/dist"
		}
		path := filepath.Join(webDir, filepath.Clean("/"+r.URL.Path))
		if info, e := os.Stat(path); e != nil || info.IsDir() {
			path = filepath.Join(webDir, "index.html")
		}
		http.ServeFile(w, r, path)
	}), nil
}
