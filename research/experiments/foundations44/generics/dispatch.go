// Go 1.18+ GC-shape stenciling: A and B share one Sum body that calls Val through a dictionary.
// Prints four equal checksums, then picoseconds per element: concrete, Sum[A], Sum[B], interface.
package main

import (
	"fmt"
	"time"
)

type Val interface{ Val() uint64 }
type A struct{ x uint64 }
type B struct{ x uint64 }

func (a A) Val() uint64 { return a.x * 3 }
func (b B) Val() uint64 { return b.x * 3 }

//go:noinline
func Sum[T Val](xs []T) uint64 {
	var t uint64
	for i := range xs {
		t += xs[i].Val()
	}
	return t
}

//go:noinline
func SumA(xs []A) uint64 {
	var t uint64
	for i := range xs {
		t += xs[i].Val()
	}
	return t
}

//go:noinline
func SumI(xs []Val) uint64 {
	var t uint64
	for i := range xs {
		t += xs[i].Val()
	}
	return t
}

func best(f func() uint64, n int) (uint64, int64) {
	var r uint64
	b := int64(1 << 62)
	for k := 0; k < 15; k++ {
		t0 := time.Now()
		r = f()
		if d := time.Since(t0).Nanoseconds(); d < b {
			b = d
		}
	}
	return r, b * 1000 / int64(n)
}

func main() {
	n := 1 << 20
	xs := make([]A, n)
	ys := make([]B, n)
	is := make([]Val, n)
	for i := range xs {
		xs[i] = A{uint64(i & 1023)}
		ys[i] = B{uint64(i & 1023)}
		is[i] = xs[i]
	}
	c1, p1 := best(func() uint64 { return SumA(xs) }, n)
	c2, p2 := best(func() uint64 { return Sum(xs) }, n)
	c3, p3 := best(func() uint64 { return Sum(ys) }, n)
	c4, p4 := best(func() uint64 { return SumI(is) }, n)
	fmt.Println(c1, c2, c3, c4, p1, p2, p3, p4)
}
