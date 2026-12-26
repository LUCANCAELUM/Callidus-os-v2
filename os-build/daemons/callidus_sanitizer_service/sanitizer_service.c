/*
 * Callidus OS — URL & Metadata Sanitizer Service (callidus_sanitizer_service)
 *
 * AOSP 15 hardened C11/POSIX starter daemon matching init.callidus.rc,
 * file_contexts, and callidus_sepolicy.te.
 *
 * Features:
 *  - Deterministic query tracker stripping (utm_*, fbclid, gclid, igshid, etc.)
 *  - Optional local AF_UNIX IPC socket (--socket <path>) accepting:
 *      SANITIZE <url>
 *  - Android logcat integration when compiled with Bionic (__ANDROID__)
 *  - Clean signal handling and built-in --self-test
 */
#define _POSIX_C_SOURCE 200809L

#include <ctype.h>
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

#ifdef __ANDROID__
#include <android/log.h>
#define LOG_TAG "CallidusSanitizer"
#define LOGI(fmt, ...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, fmt, ##__VA_ARGS__)
#define LOGE(fmt, ...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, fmt, ##__VA_ARGS__)
#else
#define LOGI(fmt, ...) do { fprintf(stdout, fmt "\n", ##__VA_ARGS__); fflush(stdout); } while (0)
#define LOGE(fmt, ...) do { fprintf(stderr, fmt "\n", ##__VA_ARGS__); fflush(stderr); } while (0)
#endif

static volatile sig_atomic_t g_running = 1;

static void handle_signal(int sig) {
    (void)sig;
    g_running = 0;
}

static int install_signal_handlers(void) {
    struct sigaction sa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = handle_signal;
    sigemptyset(&sa.sa_mask);
    if (sigaction(SIGTERM, &sa, NULL) != 0) return -1;
    if (sigaction(SIGINT, &sa, NULL) != 0) return -1;
    return 0;
}

static int starts_with_ci(const char *s, size_t s_len, const char *prefix) {
    size_t p_len = strlen(prefix);
    if (s_len < p_len) return 0;
    for (size_t i = 0; i < p_len; i++) {
        if (tolower((unsigned char)s[i]) != tolower((unsigned char)prefix[i])) return 0;
    }
    return 1;
}

static int equals_ci(const char *s, size_t s_len, const char *target) {
    return (s_len == strlen(target)) && starts_with_ci(s, s_len, target);
}

static int is_tracker_param(const char *key, size_t key_len) {
    static const char *const EXACT_TRACKERS[] = {
        "fbclid", "gclid", "dclid", "gbraid", "wbraid",
        "msclkid", "igshid", "mc_cid", "mc_eid", "ref",
        "ref_src", "yclid", "twclid", "_ga", "_gl", NULL
    };
    if (starts_with_ci(key, key_len, "utm_")) return 1;
    for (size_t i = 0; EXACT_TRACKERS[i] != NULL; i++) {
        if (equals_ci(key, key_len, EXACT_TRACKERS[i])) return 1;
    }
    return 0;
}

static int append_chunk(char *out, size_t out_cap, size_t *out_len, const char *src, size_t n) {
    if (*out_len + n + 1 > out_cap) return -1;
    memcpy(out + *out_len, src, n);
    *out_len += n;
    out[*out_len] = '\0';
    return 0;
}

static int sanitize_url(const char *input, char *out, size_t out_cap, int *stripped_out) {
    if (out_cap == 0) return -1;
    out[0] = '\0';
    size_t out_len = 0;
    int stripped = 0;

    const char *hash = strchr(input, '#');
    const char *q = strchr(input, '?');
    if (q != NULL && hash != NULL && q > hash) q = NULL;

    if (q == NULL) {
        if (append_chunk(out, out_cap, &out_len, input, strlen(input)) != 0) return -1;
        if (stripped_out != NULL) *stripped_out = 0;
        return 0;
    }

    if (append_chunk(out, out_cap, &out_len, input, (size_t)(q - input)) != 0) return -1;

    const char *p = q + 1;
    const char *end = (hash != NULL) ? hash : (input + strlen(input));
    int wrote_any = 0;

    while (p < end) {
        const char *amp = memchr(p, '&', (size_t)(end - p));
        const char *seg_end = (amp != NULL) ? amp : end;
        size_t seg_len = (size_t)(seg_end - p);

        if (seg_len > 0) {
            const char *eq = memchr(p, '=', seg_len);
            size_t key_len = (eq != NULL) ? (size_t)(eq - p) : seg_len;
            if (is_tracker_param(p, key_len)) {
                stripped++;
            } else {
                const char *sep = wrote_any ? "&" : "?";
                if (append_chunk(out, out_cap, &out_len, sep, 1) != 0 ||
                    append_chunk(out, out_cap, &out_len, p, seg_len) != 0) {
                    return -1;
                }
                wrote_any = 1;
            }
        }
        p = (amp != NULL) ? (amp + 1) : end;
    }

    if (hash != NULL && append_chunk(out, out_cap, &out_len, hash, strlen(hash)) != 0) {
        return -1;
    }
    if (stripped_out != NULL) *stripped_out = stripped;
    return 0;
}

static int serve_unix_socket(const char *sock_path, int max_requests) {
    struct sockaddr_un addr;
    if (strlen(sock_path) >= sizeof(addr.sun_path)) {
        LOGE("ERROR: socket path too long");
        return 1;
    }
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (fd < 0) return 1;

    unlink(sock_path);
    memset(&addr, 0, sizeof(addr));
    addr.sun_family = AF_UNIX;
    strncpy(addr.sun_path, sock_path, sizeof(addr.sun_path) - 1);

    if (bind(fd, (struct sockaddr *)&addr, sizeof(addr)) != 0 || listen(fd, 8) != 0) {
        close(fd);
        unlink(sock_path);
        return 1;
    }

    LOGI("callidus_sanitizer_service: listening on %s", sock_path);
    int handled = 0;
    while (g_running && (max_requests <= 0 || handled < max_requests)) {
        int client = accept(fd, NULL, NULL);
        if (client < 0) {
            if (errno == EINTR) continue;
            break;
        }
        char buf[4096];
        ssize_t n = read(client, buf, sizeof(buf) - 1);
        if (n > 0) {
            buf[n] = '\0';
            while (n > 0 && (buf[n - 1] == '\n' || buf[n - 1] == '\r')) {
                buf[--n] = '\0';
            }
            if (strncmp(buf, "SANITIZE ", 9) == 0) {
                char out[4096];
                int stripped = 0;
                if (sanitize_url(buf + 9, out, sizeof(out), &stripped) == 0) {
                    char reply[4200];
                    int len = snprintf(reply, sizeof(reply), "OK stripped=%d url=%s\n", stripped, out);
                    if (len > 0) {
                        ssize_t _w = write(client, reply, (size_t)len);
                        (void)_w;
                    }
                } else {
                    const char *err = "ERR url_too_long\n";
                    ssize_t _w = write(client, err, strlen(err));
                    (void)_w;
                }
            } else {
                const char *err = "ERR unknown_command\n";
                ssize_t _w = write(client, err, strlen(err));
                (void)_w;
            }
        }
        close(client);
        handled++;
    }

    close(fd);
    unlink(sock_path);
    return 0;
}

static int run_self_test(void) {
    char buf[512];
    int stripped = 0;
    const char *sample = "https://example.org/post?id=42&utm_source=news&fbclid=abc&page=2#top";
    const char *expected = "https://example.org/post?id=42&page=2#top";
    if (sanitize_url(sample, buf, sizeof(buf), &stripped) != 0 ||
        strcmp(buf, expected) != 0 || stripped != 2) {
        LOGE("FAIL: sanitize_url mismatch ('%s', stripped=%d)", buf, stripped);
        return 1;
    }
    LOGI("PASS: callidus_sanitizer_service self-test OK (stripped=%d trackers)", stripped);
    return 0;
}

int main(int argc, char **argv) {
    const char *sock_path = NULL;
    int max_requests = 0;

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--self-test") == 0) {
            return run_self_test();
        } else if (strcmp(argv[i], "--sanitize") == 0 && i + 1 < argc) {
            char buf[4096];
            int stripped = 0;
            if (sanitize_url(argv[++i], buf, sizeof(buf), &stripped) != 0) {
                LOGE("ERROR: URL exceeds buffer limit");
                return 1;
            }
            printf("%s\n", buf);
            return 0;
        } else if (strcmp(argv[i], "--socket") == 0 && i + 1 < argc) {
            sock_path = argv[++i];
        } else if (strcmp(argv[i], "--max-requests") == 0 && i + 1 < argc) {
            max_requests = (int)strtol(argv[++i], NULL, 10);
        } else if (strcmp(argv[i], "--help") == 0 || strcmp(argv[i], "-h") == 0) {
            fprintf(stderr,
                    "Usage: %s [--sanitize <url>] [--socket PATH] [--max-requests N] [--self-test]\n",
                    argv[0]);
            return 0;
        }
    }

    if (install_signal_handlers() != 0) return 1;
    LOGI("callidus_sanitizer_service: ready (mode=url_tracker_strip)");

    if (sock_path != NULL) {
        int rc = serve_unix_socket(sock_path, max_requests);
        LOGI("callidus_sanitizer_service: clean shutdown");
        return rc;
    }

    while (g_running) {
        pause();
    }
    LOGI("callidus_sanitizer_service: clean shutdown");
    return 0;
}
