package tools

import (
	"encoding/json"
	"errors"
	"roleprep/internal/api"
	"time"
)

type AppError struct {
	Code    string
	Message string
	Status  int
}

func (e *AppError) Error() string    { return e.Message }
func Bad(code, msg string) *AppError { return &AppError{code, msg, 400} }
func Missing() *AppError             { return &AppError{"NOT_FOUND", "This resource no longer exists.", 404} }
func Conflict(msg string) *AppError  { return &AppError{"CONFLICT", msg, 409} }
func ErrorValue(err error) (api.Error, int) {
	var e *AppError
	if errors.As(err, &e) {
		return api.Error{Code: e.Code, Message: e.Message}, e.Status
	}
	return api.Error{Code: "PERSISTENCE_FAILED", Message: "Could not save or load your workspace. Your previous saved data was preserved."}, 500
}
func Now() string             { return time.Now().UTC().Format(time.RFC3339Nano) }
func Clamp(v, lo, hi int) int { return min(max(v, lo), hi) }

func Parse[T any](b []byte) (T, error) {
	var v T
	e := json.Unmarshal(b, &v)
	if e != nil {
		return v, Bad("INVALID_REQUEST", "Invalid request fields.")
	}
	return v, nil
}
