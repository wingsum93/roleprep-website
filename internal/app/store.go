package app

import (
	"database/sql"
	"encoding/json"
	"fmt"
	_ "github.com/mattn/go-sqlite3"
	"os"
	"path/filepath"
	"roleprep/internal/api"
)

type CachedOperation struct {
	Scope  string
	Data   json.RawMessage
	Status int
}
type State struct {
	Roles       map[string]api.Role
	Ideas       map[string]api.Idea
	Questions   map[string]api.QuestionPair
	Providers   map[string]api.Provider
	Credentials map[string][]byte
	Settings    api.Settings
	Events      map[string]api.Event
	Operations  map[string]CachedOperation
}
type Store struct{ DB *sql.DB }

func OpenStore(path string) (*Store, error) {
	if path != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			return nil, err
		}
	}
	db, err := sql.Open("sqlite3", path+"?_foreign_keys=on&_busy_timeout=5000&_journal_mode=WAL")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	migrations, err := migrationFiles.ReadFile("migrations/001_initial.sql")
	if err != nil {
		return nil, err
	}
	if _, err = db.Exec(string(migrations)); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db}, nil
}
func defaults() State {
	return State{Roles: map[string]api.Role{}, Ideas: map[string]api.Idea{}, Questions: map[string]api.QuestionPair{}, Providers: map[string]api.Provider{}, Credentials: map[string][]byte{}, Events: map[string]api.Event{}, Operations: map[string]CachedOperation{}, Settings: api.Settings{Appearance: "system", Agents: []api.Selection{{Slot: "agent1"}, {Slot: "agent2"}, {Slot: "agent3"}}, Voice: api.VoiceSelection{ModelId: "openai/whisper-large-v3-turbo"}}}
}
func readRows[T any](tx *sql.Tx, table string, target map[string]T) error {
	rows, err := tx.Query("SELECT id, payload FROM " + table)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var data []byte
		var value T
		if err = rows.Scan(&id, &data); err != nil {
			return err
		}
		if err = json.Unmarshal(data, &value); err != nil {
			return err
		}
		target[id] = value
	}
	return rows.Err()
}
func (s *Store) Read() (State, error) {
	st := defaults()
	tx, err := s.DB.Begin()
	if err != nil {
		return st, err
	}
	defer tx.Rollback()
	for _, err := range []error{readRows(tx, "roles", st.Roles), readRows(tx, "ideas", st.Ideas), readRows(tx, "questions", st.Questions), readRows(tx, "providers", st.Providers), readRows(tx, "events", st.Events)} {
		if err != nil {
			return st, err
		}
	}
	var data []byte
	err = tx.QueryRow("SELECT payload FROM settings WHERE id=1").Scan(&data)
	if err == nil {
		if err = json.Unmarshal(data, &st.Settings); err != nil {
			return st, err
		}
	} else if err != sql.ErrNoRows {
		return st, err
	}
	rows, err := tx.Query("SELECT provider_id,ciphertext FROM credentials")
	if err != nil {
		return st, err
	}
	for rows.Next() {
		var id string
		var b []byte
		if err = rows.Scan(&id, &b); err != nil {
			rows.Close()
			return st, err
		}
		st.Credentials[id] = b
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return st, err
	}
	rows, err = tx.Query("SELECT id,scope,response,status FROM operations")
	if err != nil {
		return st, err
	}
	for rows.Next() {
		var id string
		var c CachedOperation
		var raw []byte
		if err = rows.Scan(&id, &c.Scope, &raw, &c.Status); err != nil {
			rows.Close()
			return st, err
		}
		c.Data = raw
		st.Operations[id] = c
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return st, err
	}
	return st, tx.Commit()
}

// Save commits one small private-workspace snapshot as normalized rows. The service
// serializes mutations; readers see the previous or next complete SQL transaction.
func (s *Store) Save(st State) error {
	tx, err := s.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, table := range []string{"questions", "ideas", "roles", "credentials", "providers", "events", "settings", "operations"} {
		if _, err = tx.Exec("DELETE FROM " + table); err != nil {
			return err
		}
	}
	insert := func(table, id string, value any, columns string, args ...any) error {
		b, e := json.Marshal(value)
		if e != nil {
			return e
		}
		params := []any{id, string(b)}
		params = append(params, args...)
		q := "INSERT INTO " + table + " (id,payload" + columns + ") VALUES (?,?"
		for range args {
			q += ",?"
		}
		q += ")"
		_, e = tx.Exec(q, params...)
		return e
	}
	for id, v := range st.Roles {
		if err = insert("roles", id, v, ""); err != nil {
			return err
		}
	}
	for id, v := range st.Ideas {
		if err = insert("ideas", id, v, ",role_id", v.RoleId); err != nil {
			return err
		}
	}
	for id, v := range st.Questions {
		if err = insert("questions", id, v, ",idea_id", v.IdeaId); err != nil {
			return err
		}
	}
	for id, v := range st.Providers {
		if err = insert("providers", id, v, ",type", v.Type); err != nil {
			return err
		}
	}
	for id, b := range st.Credentials {
		if _, err = tx.Exec("INSERT INTO credentials(provider_id,ciphertext) VALUES (?,?)", id, b); err != nil {
			return err
		}
	}
	for id, v := range st.Events {
		if err = insert("events", id, v, ""); err != nil {
			return err
		}
	}
	b, err := json.Marshal(st.Settings)
	if err != nil {
		return err
	}
	if _, err = tx.Exec("INSERT INTO settings(id,payload) VALUES (1,?)", string(b)); err != nil {
		return err
	}
	for id, v := range st.Operations {
		if _, err = tx.Exec("INSERT INTO operations(id,scope,response,status) VALUES (?,?,?,?)", id, v.Scope, string(v.Data), v.Status); err != nil {
			return fmt.Errorf("save operation: %w", err)
		}
	}
	return tx.Commit()
}
