/* test_frame_abi.c - the B11 frame-ABI gate on a real adapter (graphics/docs/shader-flow.md, "Owner
 * pass"; docs/hardware-pass.md).
 *
 * Dispatches the probe build of core/frame_setup, whose value expression folds in
 * asuint(g_frame.view[1][2]), and compares every word of the readback with the CPU oracle. A host and a
 * shader that disagree about the frame-constant layout read a different float there and fail. Four
 * runs: the reference frame, the same frame again (must repeat exactly), the frame with only view[9]
 * changed (must not change), and the frame with view[6] changed (must change and match the oracle).
 *
 *   test_frame_abi vulkan|d3d12 SHADER_ROOT [READBACK_DIR]
 *
 * Exit 0 pass, 1 fail, 77 not run (no device for the backend). The last line is the verdict;
 * READBACK_DIR receives each run's 256 bytes as frame-abi-<backend>-<run>.bin.
 */
#include "../include/grail/grail_bindless.h"
#include "../include/grail/grail_backend_vulkan.h"
#include "../include/grail/grail_rhi.h"
#include "../include/grail/grail_shader.h"

#include <stdio.h>
#include <string.h>

enum { kCount = 64 };

static unsigned log_errors = 0;

static void on_log(void *user, int32_t severity, gr_str message)
{
    (void)user;
    if (severity >= 2)
        ++log_errors;
    fprintf(stderr, "grail[%d]: %.*s\n", (int)severity, (int)message.len, message.data);
}

/* The CPU oracle: the probe shader's value expression evaluated on the host. */
static uint32_t oracle(float view6, uint32_t i)
{
    uint32_t bits, x;
    memcpy(&bits, &view6, sizeof(bits));
    x = bits ^ 12345u ^ (i * 0x9E3779B9u);
    x = (x ^ (x >> 16)) * 0x7FEB352Du;
    return x ^ (x >> 15);
}

static int fail(const char *what, gr_result r)
{
    printf("frame-abi: FAIL %s (%s)\n", what, gr_result_name(r));
    return 1;
}

int main(int argc, char **argv)
{
    static const struct { const char *name; float view6, view9; } runs[4] = {
        { "reference", 1.0f, -2.0f }, { "repeat", 1.0f, -2.0f }, { "view9", 1.0f, 7.5f }, { "view6", -2.0f, -2.0f },
    };
    uint32_t words[4][kCount];
    gr_backend backend;
    gr_device_desc dd;
    gr_device_caps caps;
    gr_handle device = GR_NULL_HANDLE, library = GR_NULL_HANDLE, shader = GR_NULL_HANDLE;
    gr_handle pipeline = GR_NULL_HANDLE, buffer = GR_NULL_HANDLE, pool = GR_NULL_HANDLE, cmd = GR_NULL_HANDLE;
    gr_handle queue = GR_NULL_HANDLE, fence = GR_NULL_HANDLE;
    gr_shader_library_desc ld;
    gr_pipeline_desc pd;
    gr_buffer_desc bd;
    gr_cmd_pool_desc cpd;
    gr_cmd_alloc_info cai;
    gr_result r;
    uint32_t slot, run, i, wrong = 0;
    int validation = 1;
    const char *dir = argc > 3 ? argv[3] : NULL;

    if (argc < 3 || (strcmp(argv[1], "vulkan") != 0 && strcmp(argv[1], "d3d12") != 0)) {
        fprintf(stderr, "usage: test_frame_abi vulkan|d3d12 SHADER_ROOT [READBACK_DIR]\n");
        return 2;
    }
    backend = strcmp(argv[1], "vulkan") == 0 ? GR_BACKEND_VULKAN : GR_BACKEND_D3D12;

    /* Validation on when the machine has it; a run without it says so instead of pretending. */
    memset(&dd, 0, sizeof(dd));
    dd.head.size = (uint32_t)sizeof(dd);
    dd.backend = backend;
    dd.flags = GR_DEVICE_HEADLESS | GR_DEVICE_VALIDATION;
    dd.app_name = (gr_str){ "grail-frame-abi", 15, 0 };
    dd.log = on_log;
    r = gr_device_create(&dd, &device);
    if (r != GR_OK) {
        validation = 0;
        dd.flags = GR_DEVICE_HEADLESS;
        r = gr_device_create(&dd, &device);
    }
    if (r != GR_OK || device == GR_NULL_HANDLE) {
        printf("frame-abi: not run (no %s device: %s)\n", argv[1], gr_result_name(r));
        return 77;
    }
    log_errors = 0; /* the refused validation attempt logged its reason; only the run counts */
    memset(&caps, 0, sizeof(caps));
    caps.head.size = (uint32_t)sizeof(caps);
    if (gr_device_get_caps(device, &caps) == GR_OK)
        printf("frame-abi: device %s, %s API %u.%u.%u, validation %s\n", caps.device_name, argv[1],
               caps.api_major, caps.api_minor, caps.api_patch, validation ? "on" : "unavailable");

    memset(&ld, 0, sizeof(ld));
    ld.head.size = (uint32_t)sizeof(ld);
    ld.root = (gr_str){ argv[2], (uint32_t)strlen(argv[2]), 0 };
    if ((r = gr_shader_library_open(&ld, &library)) != GR_OK) return fail("open the shader library", r);
    if ((r = gr_shader_create_resolved(device, library, (gr_str){ "core/frame_setup", 16, 0 },
                                       GR_SHADER_STAGE_COMPUTE, 0, &shader)) != GR_OK)
        return fail("create core/frame_setup", r);
    memset(&pd, 0, sizeof(pd));
    pd.head.size = (uint32_t)sizeof(pd);
    pd.name = (gr_str){ "frame-abi", 9, 0 };
    pd.shaders[GR_SHADER_STAGE_COMPUTE] = shader;
    if ((r = gr_pipeline_create(device, &pd, &pipeline)) != GR_OK) return fail("create the pipeline", r);
    if ((r = gr_pipeline_commit(device, NULL)) != GR_OK) return fail("commit the pipeline", r);

    memset(&bd, 0, sizeof(bd));
    bd.head.size = (uint32_t)sizeof(bd);
    bd.size = kCount * 4u;
    bd.usage = GR_BUFFER_USAGE_STORAGE | GR_BUFFER_USAGE_TRANSFER_SRC | GR_BUFFER_USAGE_TRANSFER_DST;
    bd.memory = GR_MEMORY_UPLOAD;
    if ((r = gr_buffer_create(device, &bd, &buffer)) != GR_OK) return fail("create the storage buffer", r);
    slot = gr_buffer_bindless_index(buffer);
    if (slot == GR_BINDLESS_INDEX_NONE) return fail("bind the storage buffer", GR_ERROR_BACKEND);

    memset(&cpd, 0, sizeof(cpd));
    cpd.head.size = (uint32_t)sizeof(cpd);
    cpd.queue = GR_QUEUE_GRAPHICS;
    if ((r = gr_cmd_pool_create(device, &cpd, &pool)) != GR_OK) return fail("create a command pool", r);
    memset(&cai, 0, sizeof(cai));
    cai.head.size = (uint32_t)sizeof(cai);
    cai.pool = pool;
    if ((r = gr_cmd_alloc(&cai, &cmd)) != GR_OK) return fail("allocate a command buffer", r);
    if ((r = gr_device_queue(device, GR_QUEUE_GRAPHICS, &queue)) != GR_OK) return fail("get the queue", r);
    if ((r = gr_fence_create(device, 0, &fence)) != GR_OK) return fail("create a fence", r);

    for (run = 0; run < 4; ++run) {
        gr_frame_constants frame;
        gr_barrier barrier;
        gr_submit submit;
        gr_result waited = GR_ERROR_BACKEND;
        uint64_t value = 0;
        uint32_t push[4] = { slot, kCount, 12345u, 0 };
        uint32_t zero[kCount];

        /* Zero the frame, then exactly the fields the procedure names. */
        memset(&frame, 0, sizeof(frame));
        frame.version = GR_FRAME_CONSTANTS_VERSION;
        frame.view[6] = runs[run].view6;
        frame.view[9] = runs[run].view9;
        if ((r = gr_frame_constants_write(device, 0, &frame)) != GR_OK) return fail("write the frame constants", r);
        memset(zero, 0, sizeof(zero));
        if ((r = gr_buffer_write(buffer, 0, (gr_span_u8){ (const uint8_t *)zero, sizeof(zero) })) != GR_OK)
            return fail("clear the storage buffer", r);

        if ((r = gr_cmd_reset(cmd)) != GR_OK || (r = gr_cmd_begin(cmd)) != GR_OK) return fail("begin recording", r);
        if ((r = gr_cmd_push_frame_offset(cmd, 0)) != GR_OK) return fail("select the frame slot", r);
        memset(&barrier, 0, sizeof(barrier));
        barrier.resource = buffer;
        barrier.src_state = GR_STATE_GENERAL;
        barrier.dst_state = GR_STATE_GENERAL;
        if ((r = gr_cmd_barrier(cmd, &barrier, 1)) != GR_OK) return fail("barrier before the dispatch", r);
        if ((r = gr_cmd_bind_pipeline(cmd, pipeline)) != GR_OK) return fail("bind the pipeline", r);
        if ((r = gr_cmd_push_constants(cmd, 0, (gr_span_u8){ (const uint8_t *)push, sizeof(push) })) != GR_OK)
            return fail("push constants", r);
        if ((r = gr_cmd_dispatch(cmd, 1, 1, 1)) != GR_OK) return fail("dispatch", r);
        /* Make the writes visible to the host read: a host-copy transition on Vulkan, the UAV
         * barrier the D3D12 backend issues for GENERAL -> GENERAL on an upload-heap buffer. */
        barrier.dst_state = backend == GR_BACKEND_VULKAN ? GR_STATE_COPY_SOURCE_HOST : GR_STATE_GENERAL;
        if ((r = gr_cmd_barrier(cmd, &barrier, 1)) != GR_OK) return fail("barrier after the dispatch", r);
        if ((r = gr_cmd_end(cmd)) != GR_OK) return fail("end recording", r);
        memset(&submit, 0, sizeof(submit));
        submit.head.size = (uint32_t)sizeof(submit);
        submit.queue = queue;
        submit.cmds = &cmd;
        submit.cmd_count = 1;
        if ((r = gr_submit_commands(&submit, &value)) != GR_OK) return fail("submit", r);
        if ((r = gr_fence_wait(fence, value, 10ull * 1000ull * 1000ull * 1000ull, &waited)) != GR_OK || waited != GR_OK)
            return fail("wait for the dispatch", r != GR_OK ? r : waited);
        if ((r = gr_buffer_read(buffer, 0, (gr_mut_span_u8){ (uint8_t *)words[run], sizeof(words[run]) })) != GR_OK)
            return fail("read back", r);

        for (i = 0, wrong = 0; i < kCount; ++i)
            if (words[run][i] != oracle(runs[run].view6, i))
                ++wrong;
        printf("frame-abi: run %s (view[6]=%g view[9]=%g): %u/%u words match the oracle, word 0 = 0x%08x\n",
               runs[run].name, (double)runs[run].view6, (double)runs[run].view9, kCount - wrong, kCount,
               words[run][0]);
        if (dir) {
            char path[1024];
            FILE *f;
            snprintf(path, sizeof(path), "%s/frame-abi-%s-%s.bin", dir, argv[1], runs[run].name);
            if ((f = fopen(path, "wb")) != NULL) {
                fwrite(words[run], 1, sizeof(words[run]), f);
                fclose(f);
            }
        }
        if (wrong)
            break;
    }

#ifndef _WIN32 /* the validation report lives in the Vulkan probe, which the Windows build leaves out */
    if (backend == GR_BACKEND_VULKAN && validation) {
        gr_vk_validation_report report;
        memset(&report, 0, sizeof(report));
        report.head.size = (uint32_t)sizeof(report);
        if (gr_vk_validation(device, &report) == GR_OK && report.error_count) {
            printf("frame-abi: FAIL %u validation error(s)\n", report.error_count);
            return 1;
        }
    }
#endif
    if (wrong) {
        printf("frame-abi: FAIL run %s differs from the oracle in %u word(s)\n", runs[run].name, wrong);
        return 1;
    }
    if (memcmp(words[0], words[1], sizeof(words[0])) != 0) {
        printf("frame-abi: FAIL the same frame read back differently\n");
        return 1;
    }
    if (memcmp(words[0], words[2], sizeof(words[0])) != 0) {
        printf("frame-abi: FAIL changing view[9] changed the result: view[1][2] is not at byte 24\n");
        return 1;
    }
    if (memcmp(words[0], words[3], sizeof(words[0])) == 0) {
        printf("frame-abi: FAIL changing view[6] did not change the result: the shader ignores view[1][2]\n");
        return 1;
    }
    if (log_errors) {
        printf("frame-abi: FAIL %u error(s) logged by the backend\n", log_errors);
        return 1;
    }
    printf("frame-abi: pass (%s, validation %s)\n", argv[1], validation ? "on" : "unavailable");
    return 0;
}
