// Go rival: stackful goroutines, unstructured `go`, explicit context cancellation.
//   rival      yield cost (GOMAXPROCS=1) and an escaping goroutine
//   rival K    K goroutines parked on a channel for 700 ms, for an RSS sample
package main

import (
	"fmt"
	"os"
	"runtime"
	"strconv"
	"time"
)

func leak() {
	ch := make(chan int)
	go func() { <-ch }() // nothing joins it; it outlives leak()
}

func main() {
	if len(os.Args) > 1 {
		k, _ := strconv.Atoi(os.Args[1])
		gate, done := make(chan struct{}), make(chan int, k)
		for i := 0; i < k; i++ {
			go func(i int) { <-gate; done <- i }(i)
		}
		time.Sleep(700 * time.Millisecond)
		close(gate)
		for i := 0; i < k; i++ {
			<-done
		}
		fmt.Println(k)
		return
	}
	runtime.GOMAXPROCS(1)
	n, fin := 2000000, make(chan bool)
	spin := func() {
		for i := 0; i < n; i++ {
			runtime.Gosched()
		}
		fin <- true
	}
	start := time.Now()
	go spin()
	go spin()
	<-fin
	<-fin
	fmt.Printf("yield_ns %.1f\n", float64(time.Since(start).Nanoseconds())/float64(2*n))
	before := runtime.NumGoroutine()
	leak()
	time.Sleep(10 * time.Millisecond)
	fmt.Printf("escaped %d\n", runtime.NumGoroutine()-before)
}
