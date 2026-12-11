package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"roleprep/internal/app"
	"syscall"
	"time"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
func run() error {
	key, err := base64.StdEncoding.DecodeString(os.Getenv("ROLEPREP_ENCRYPTION_KEY"))
	if err != nil || len(key) != 32 {
		return fmt.Errorf("set ROLEPREP_ENCRYPTION_KEY to a base64-encoded 32-byte key; see .env.example")
	}
	dbPath := os.Getenv("ROLEPREP_DB")
	if dbPath == "" {
		dbPath = "data/roleprep.db"
	}
	store, err := app.OpenStore(dbPath)
	if err != nil {
		return err
	}
	defer store.DB.Close()
	demo := os.Getenv("ROLEPREP_DEMO") == "true"
	service, err := app.NewService(store, key, demo, nil)
	if err != nil {
		return err
	}
	handler, err := app.Handler(service)
	if err != nil {
		return err
	}
	addr := os.Getenv("ROLEPREP_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	host, _, err := net.SplitHostPort(addr)
	if err != nil || net.ParseIP(host) == nil || !net.ParseIP(host).IsLoopback() {
		return fmt.Errorf("ROLEPREP_ADDR must use a loopback IP address")
	}
	server := &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 120 * time.Second, IdleTimeout: 60 * time.Second}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdown)
	}()
	log.Printf("RolePrep http://%s (demo=%t)", addr, demo)
	if err = server.ListenAndServe(); err != http.ErrServerClosed {
		return err
	}
	return nil
}
