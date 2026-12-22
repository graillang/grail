# grail graphics foundation: build the C ABI implementation and its tests, compile the shaders
# offline, and verify the reflection the tool produced. The tests need only a C compiler, which
# is what keeps the ABI checkable on a machine with no GPU and no display.
#
#   make test          build and run every test
#   make shaders       compile graphics/shaders to SPIR-V + DXIL + reflection (needs dxc)
#   make shader-check  compile, then verify every blob (base and per-permutation) in C
#   make perm-test     prove each permutation really compiles to its own bytecode (needs bun)
#   make vk-probe      ask the driver what it is, under the exclusive GPU lock (talks to a GPU)
#   make vk-smoke      create a real device and pipeline headless, under the same lock
#   make d3d12-smoke   build the D3D12 backend for Windows with zig cc and run it under Wine
#   make clean
#
# DXC is looked up by the tool: $DXC, then Abundance's pinned tools cache, then PATH.

CC      ?= cc
CFLAGS  ?= -std=c11 -Wall -Wextra -Wpedantic -Werror -O1 -g
INCLUDES = -Iinclude
BUILD   := ../.work/graphics

SRC := src/grail_core.c src/grail_reflect.c src/grail_wire.c src/grail_shader_library.c \
       src/grail_vk_common.c src/grail_vk_probe.c src/grail_vulkan.c \
       src/grail_d3d12.c src/grail_graph.c src/grail_sdl.c src/grail_null.c src/grail_null_window.c
# dlopen is how the Vulkan backend resolves its loader, so every binary that links the
# implementation needs it.
LDLIBS ?= -ldl
OBJ := $(patsubst src/%.c,$(BUILD)/%.o,$(SRC))
# Every header is a dependency of every object. Without this an ABI change to a header leaves
# stale objects linked against the new declarations — which is exactly how a version bump goes
# unnoticed until something reads the wrong field.
HEADERS := $(wildcard include/grail/*.h) src/grail_internal.h src/grail_vk_common.h src/grail_sdl.h
TESTS := abi device wire library graph
GPU_TESTS := vk_probe vk_backend
TEST_BINS := $(patsubst %,$(BUILD)/test_%,$(TESTS))
BLOBS := $(shell find ../.work/shaders -name '*.refl.bin' 2>/dev/null)

.PHONY: all lib test shaders shader-check perm-test vk-probe vk-smoke vk-surface vk-cache d3d12-smoke d3d12-present tool clean

lib: $(BUILD)/libgrail_graphics.a

$(BUILD)/libgrail_graphics.a: $(OBJ) | $(BUILD)
	ar rcs $@ $(OBJ)

all: test

$(BUILD):
	mkdir -p $(BUILD)

$(BUILD)/%.o: src/%.c $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -c $< -o $@

# Each test links the whole implementation: the ABI is small enough that partial linking would
# only hide a missing entry point until it was called.
$(BUILD)/test_%: tests/test_%.c $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) $(LDLIBS)

test: $(TEST_BINS)
	@for t in $(TEST_BINS); do ./$$t || exit 1; done

# The C reflection inspector. It is what makes the tool's output trustworthy: it opens every
# blob, validates it, recomputes the layout digest with an independent implementation and
# compares every frame-constant member offset against offsetof().
$(BUILD)/grail-reflect: src/grail_reflect_tool.c shaders/include/grail_frame.def $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) $(LDLIBS)

tool: $(BUILD)/grail-reflect

shaders:
	node tools/shader.mjs --all

shader-check: shaders tool $(BUILD)/test_library
	@set -e; for blob in $$(find ../.work/shaders -name '*.refl.bin'); do \
		$(BUILD)/grail-reflect $$blob >/dev/null || { \
			echo "FAILED: $$blob"; $(BUILD)/grail-reflect $$blob; exit 1; }; \
	done; echo "all reflection blobs verified"
	@set -e; node tools/shader.mjs --all --permutations 2>/dev/null \
		| grep -oE 'domain [A-Za-z0-9_]+ +id=0x[0-9a-f]+' | sed 's/^domain //' | tr -s ' ' \
		| sort -u > $(BUILD)/ids.tool; \
	for blob in $$(find ../.work/shaders -name '*.refl.bin'); do \
		$(BUILD)/grail-reflect $$blob; done \
		| grep -oE 'define [A-Za-z0-9_]+ +id=0x[0-9a-f]+' | sed 's/^define //' | tr -s ' ' \
		| sort -u > $(BUILD)/ids.c; \
	if ! diff -u $(BUILD)/ids.tool $(BUILD)/ids.c; then \
		echo "permutation name ids differ between tools/shader.mjs and src/grail_core.c"; \
		exit 1; fi; \
	echo "permutation ids agree ($$(wc -l < $(BUILD)/ids.c) define(s))"
	@# And resolve the artifacts the tool just wrote, through the C library, so the naming the
	@# tool produces and the naming the library parses are proven to be one convention.
	$(BUILD)/test_library ../.work/shaders

# The per-permutation build is only meaningful if the variants differ, so this runs the test
# that proves it rather than asserting it in prose.
perm-test: shaders
	bun test tests/shader_permutations.test.mjs

# The Vulkan probe. It creates an instance and queries only — no device, no memory, no work — but
# it still talks to a driver, so it takes this host's exclusive GPU lock and refuses while the
# game is running, exactly as every other program that touches the GPU here does.
GPU_LOCK = /run/user/$(shell id -u)/ab-engine-gpu.lock
$(BUILD)/grail-vk-probe: src/grail_vk_probe_main.c $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) -ldl

$(BUILD)/test_vk_cache: tests/test_vk_cache.c $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) $(LDLIBS)

$(BUILD)/test_vk_surface: tests/test_vk_surface.c $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) $(LDLIBS)

$(BUILD)/test_vk_backend: tests/test_vk_backend.c $(OBJ) $(HEADERS) | $(BUILD)
	$(CC) $(CFLAGS) $(INCLUDES) -o $@ $< $(OBJ) $(LDLIBS)

# The window and surface path. The validation layer is not installed system-wide on this host, so
# it is pointed at the pinned Vulkan SDK instead of requiring a system install.
vk-surface: shaders $(BUILD)/test_vk_surface
	@if pgrep -x Abundance >/dev/null; then echo "refusing: the game is running"; exit 1; fi
	@if [ -d "$(VK_SDK)" ]; then \
		echo "validation layer: $(VK_SDK)"; \
		$(VK_LAYER_ENV) flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_surface; \
	else \
		echo "pinned Vulkan SDK not found; running without the validation layer"; \
		flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_surface; \
	fi

# The backend smoke test: a real device, real shader modules, a real pipeline, destroyed cleanly.
# The validation layer lives only in the pinned SDK on this host, so every GPU test points the
# loader at it rather than requiring a system install.
VK_SDK ?= $(HOME)/.cache/abundance/engine-tools/vulkan_sdk-1.4.363.0/1.4.363.0/x86_64
VK_LAYER_ENV = VK_LAYER_PATH=$(VK_SDK)/share/vulkan/explicit_layer.d LD_LIBRARY_PATH=$(VK_SDK)/lib:$$LD_LIBRARY_PATH

vk-smoke: shaders $(BUILD)/test_vk_backend
	@if pgrep -x Abundance >/dev/null; then echo "refusing: the game is running"; exit 1; fi
	@if [ -d "$(VK_SDK)" ]; then \
		$(VK_LAYER_ENV) flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_backend ../.work/shaders; \
	else \
		echo "pinned Vulkan SDK not found; running without the validation layer"; \
		flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_backend ../.work/shaders; \
	fi

# Pipeline-cache persistence, across three separate processes so "the next run accepts the blob"
# means what it says: build and save, load and use, then refuse a corrupt file.
vk-cache: shaders $(BUILD)/test_vk_cache
	@if pgrep -x Abundance >/dev/null; then echo "refusing: the game is running"; exit 1; fi
	@rm -f /tmp/grail-pso-cache.bin
	@$(VK_LAYER_ENV) flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_cache run /tmp/grail-pso-cache.bin || exit $$?
	@test -s /tmp/grail-pso-cache.bin || { echo "no cache file written"; exit 1; }
	@$(VK_LAYER_ENV) flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_cache verify /tmp/grail-pso-cache.bin || exit $$?
	@$(VK_LAYER_ENV) flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_cache corrupt /tmp/grail-pso-cache.bin || exit $$?

vk-probe: $(BUILD)/grail-vk-probe $(BUILD)/test_vk_probe
	@if pgrep -x Abundance >/dev/null; then \
		echo "refusing: the game is running"; exit 1; fi
	flock -w 600 $(GPU_LOCK) $(BUILD)/grail-vk-probe; rc=$$?; \
	flock -w 600 $(GPU_LOCK) $(BUILD)/test_vk_probe || exit $$?; \
	exit $$rc

# D3D12 runs on Windows, and under Wine on Linux, whose d3d12.dll is vkd3d over the host Vulkan
# driver. zig cc supplies the MinGW-w64 d3d12/dxgi headers and import libraries; the probe tool is
# Vulkan-only and stays out of the Windows build.
ZIG ?= zig
WINE ?= wine
WIN_CC = $(ZIG) cc -target x86_64-windows-gnu
WIN_BUILD := $(BUILD)/windows-x86_64
WIN_SRC := $(filter-out src/grail_vk_probe.c,$(SRC))
WIN_OBJ := $(patsubst src/%.c,$(WIN_BUILD)/%.o,$(WIN_SRC))

$(WIN_BUILD):
	mkdir -p $@

$(WIN_BUILD)/%.o: src/%.c $(HEADERS) | $(WIN_BUILD)
	$(WIN_CC) $(CFLAGS) $(INCLUDES) -c $< -o $@

$(WIN_BUILD)/test_d3d12_backend.exe: tests/test_d3d12_backend.c $(WIN_OBJ) $(HEADERS) | $(WIN_BUILD)
	$(WIN_CC) $(CFLAGS) $(INCLUDES) $< $(WIN_OBJ) -ld3d12 -ldxgi -o $@

# The offline shaders are DXIL for shader model 6.6. Wine's built-in vkd3d stops at 6.2, so the
# smoke test runs on vkd3d-proton (shipped with Proton), copied next to the test executable and
# selected with a DLL override; nothing in a user's Wine or Steam prefix is changed.
VKD3D_PROTON ?= $(HOME)/.local/share/Steam/steamapps/common/Proton - Experimental/files/lib/wine/vkd3d-proton

$(WIN_BUILD)/test_d3d12_present.exe: tests/test_d3d12_present.c $(WIN_OBJ) $(HEADERS) | $(WIN_BUILD)
	$(WIN_CC) $(CFLAGS) $(INCLUDES) $< $(WIN_OBJ) -ld3d12 -ldxgi -o $@

# The same gate for macOS hosts, Vulkan through MoltenVK, cross-built with zig. Only the Vulkan
# headers come from VULKAN_HEADERS (vulkan/ and vk_video/), never the host's libc headers.
VULKAN_HEADERS ?= /usr/include
MAC_VK := $(BUILD)/vulkan-headers

$(MAC_VK)/vulkan/vulkan.h:
	mkdir -p $(MAC_VK) && ln -sfn $(VULKAN_HEADERS)/vulkan $(MAC_VK)/vulkan && ln -sfn $(VULKAN_HEADERS)/vk_video $(MAC_VK)/vk_video

$(BUILD)/macos-%/test_frame_abi: tests/test_frame_abi.c $(SRC) $(HEADERS) $(MAC_VK)/vulkan/vulkan.h
	mkdir -p $(dir $@)
	$(ZIG) cc -target $*-macos $(CFLAGS) $(INCLUDES) -isystem $(MAC_VK) $< $(SRC) -o $@

# The B11 frame-ABI gate for Windows hosts (tools/owner-pass.mjs runs it natively, on D3D12 and Vulkan).
$(WIN_BUILD)/test_frame_abi.exe: tests/test_frame_abi.c $(WIN_OBJ) $(HEADERS) | $(WIN_BUILD)
	$(WIN_CC) $(CFLAGS) $(INCLUDES) $< $(WIN_OBJ) -ld3d12 -ldxgi -o $@

d3d12-smoke: shaders $(WIN_BUILD)/test_d3d12_backend.exe
	@if pgrep -x Abundance >/dev/null; then echo "refusing: the game is running"; exit 1; fi
	@test -f "$(VKD3D_PROTON)/x86_64-windows/d3d12.dll" || { echo "vkd3d-proton not found at $(VKD3D_PROTON); set VKD3D_PROTON"; exit 1; }
	cp "$(VKD3D_PROTON)/x86_64-windows/d3d12.dll" "$(VKD3D_PROTON)/x86_64-windows/d3d12core.dll" $(WIN_BUILD)/
	cd $(WIN_BUILD) && WINEDLLOVERRIDES='d3d12,d3d12core=n,b' flock -w 600 $(GPU_LOCK) $(WINE) test_d3d12_backend.exe ../../shaders

# Presentation needs a display (run it on a private one) and DXGI from DXVK, which is what pairs
# with vkd3d-proton (Wine's own dxgi.dll speaks to Wine's vkd3d). SDL3 is the official Windows
# release DLL (SDL3_DLL), loaded at run time like libSDL3 on Linux.
DXVK ?= $(HOME)/.local/share/Steam/steamapps/common/Proton - Experimental/files/lib/wine/dxvk
SDL3_DLL ?= $(HOME)/.cache/grail/sdl3/SDL3.dll

d3d12-present: $(WIN_BUILD)/test_d3d12_present.exe
	@test -n "$$DISPLAY$$WAYLAND_DISPLAY" || { echo "d3d12-present needs a display"; exit 1; }
	@test -f "$(SDL3_DLL)" || { echo "SDL3.dll not found at $(SDL3_DLL); set SDL3_DLL"; exit 1; }
	cp "$(VKD3D_PROTON)/x86_64-windows/d3d12.dll" "$(VKD3D_PROTON)/x86_64-windows/d3d12core.dll" "$(DXVK)/x86_64-windows/dxgi.dll" "$(SDL3_DLL)" $(WIN_BUILD)/
	cd $(WIN_BUILD) && WINEDLLOVERRIDES='d3d12,d3d12core,dxgi=n,b' flock -w 600 $(GPU_LOCK) $(WINE) test_d3d12_present.exe

clean:
	rm -rf $(BUILD)
