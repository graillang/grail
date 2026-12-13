package main

import (
	"testing"
	"testing/synctest"
	"time"
)

// Go 1.25 synctest: inside the bubble the clock is virtual and advances when every goroutine waits.
func TestVirtualHour(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		start, done := time.Now(), make(chan bool)
		go func() { time.Sleep(time.Hour); done <- true }()
		<-done
		if time.Since(start) != time.Hour {
			t.Fatal("clock is not virtual")
		}
	})
}
