package main

import "testing"

func TestListenAddressPolicy(t *testing.T) {
	for _, test := range []struct {
		addr      string
		container bool
		allowed   bool
	}{
		{"127.0.0.1:8080", false, true},
		{"[::1]:8080", false, true},
		{"0.0.0.0:8080", false, false},
		{"[::]:8080", false, false},
		{"0.0.0.0:8080", true, true},
		{"[::]:8080", true, true},
		{"192.168.1.2:8080", true, false},
		{"localhost:8080", true, false},
		{":8080", true, false},
	} {
		if allowed := validateListenAddress(test.addr, test.container) == nil; allowed != test.allowed {
			t.Errorf("addr=%q container=%t: allowed=%t, want %t", test.addr, test.container, allowed, test.allowed)
		}
	}
}
