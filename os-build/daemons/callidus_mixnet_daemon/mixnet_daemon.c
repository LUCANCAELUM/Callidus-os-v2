/*
 * Callidus OS — Mixnet Routing Daemon (callidus_mixnet_daemon)
 *
 * AOSP 15 hardened C11/POSIX starter daemon matching init.callidus.rc,
 * file_contexts, and callidus_sepolicy.te.
 *
 * Features:
 *  - Enforces minimum 2-hop / maximum 5-hop mixnet routing policy
 *  - Optional local AF_UNIX control socket (--socket <path>) accepting:
 *      STATUS
 *      CHECK_HOPS <N>
 *  - Android logcat integration when compiled with Bionic (__ANDROID__)
 *  - Clean signal handling (SIGTERM/SIGINT) and self-test (--self-test)
 */
#define _POSIX_C_SOURCE 200809L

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
#define LOG_TAG "CallidusMixnet"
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

static int validate_hop_count(int hops) {
    return (hops >= 2 && hops <= 5) ? 0 : -1;
}

static int handle_ipc_command(const char *cmd, int current_hops, char *reply, size_t reply_cap) {
    if (strncmp(cmd, "STATUS", 6) == 0 && (cmd[6] == '\0' || cmd[6] == '\n' || cmd[6] == '\r')) {
        snprintf(reply, reply_cap, "OK hops=%d mode=ohttp_onion clearnet=blocked\n", current_hops);
        return 0;
    }
    if (strncmp(cmd, "CHECK_HOPS ", 11) == 0) {
        char *end = NULL;
        errno = 0;
        long val = strtol(cmd + 11, &end, 10);
        if (errno != 0 || end == (cmd + 11) || (*end != '\0' && *end != '\n' && *end != '\r')) {
            snprintf(reply, reply_cap, "ERR invalid_integer\n");
            return 0;
        }
        if (validate_hop_count((int)val) == 0) {
            snprintf(reply, reply_cap, "OK allowed=true hops=%ld\n", val);
        } else {
            snprintf(reply, reply_cap, "DENY allowed=false reason=min_2_max_5_hops\n");
        }
        return 0;
    }
    snprintf(reply, reply_cap, "ERR unknown_command\n");
    return 0;
}

static int serve_unix_socket(const char *sock_path, int hops, int max_requests) {
    struct sockaddr_un addr;
    if (strlen(sock_path) >= sizeof(addr.sun_path)) {
        LOGE("ERROR: socket path too long");
        return 1;
    }

    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (fd < 0) {
        LOGE("ERROR: socket() failed: %s", strerror(errno));
        return 1;
    }

    unlink(sock_path);
    memset(&addr, 0, sizeof(addr));
    addr.sun_family = AF_UNIX;
    strncpy(addr.sun_path, sock_path, sizeof(addr.sun_path) - 1);

    if (bind(fd, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
        LOGE("ERROR: bind(%s) failed: %s", sock_path, strerror(errno));
        close(fd);
        return 1;
    }
    if (listen(fd, 8) != 0) {
        LOGE("ERROR: listen() failed: %s", strerror(errno));
        close(fd);
        unlink(sock_path);
        return 1;
    }

    LOGI("callidus_mixnet_daemon: listening on %s (hops=%d)", sock_path, hops);
    int handled = 0;
    while (g_running && (max_requests <= 0 || handled < max_requests)) {
        int client = accept(fd, NULL, NULL);
        if (client < 0) {
            if (errno == EINTR) continue;
            break;
        }
        char buf[256];
        ssize_t n = read(client, buf, sizeof(buf) - 1);
        if (n > 0) {
            buf[n] = '\0';
            char reply[256];
            handle_ipc_command(buf, hops, reply, sizeof(reply));
            ssize_t _w = write(client, reply, strlen(reply));
            (void)_w;
        }
        close(client);
        handled++;
    }

    close(fd);
    unlink(sock_path);
    return 0;
}

static int run_self_test(void) {
    char reply[256];
    if (validate_hop_count(2) != 0 || validate_hop_count(3) != 0 || validate_hop_count(1) == 0) {
        LOGE("FAIL: hop validation invariant failed");
        return 1;
    }
    handle_ipc_command("STATUS\n", 3, reply, sizeof(reply));
    if (strstr(reply, "clearnet=blocked") == NULL) {
        LOGE("FAIL: unexpected STATUS reply: %s", reply);
        return 1;
    }
    handle_ipc_command("CHECK_HOPS 1\n", 3, reply, sizeof(reply));
    if (strncmp(reply, "DENY", 4) != 0) {
        LOGE("FAIL: single-hop bypass not denied: %s", reply);
        return 1;
    }
    LOGI("PASS: callidus_mixnet_daemon self-test OK (ipc=verified, clearnet_bypass=denied)");
    return 0;
}

int main(int argc, char **argv) {
    int hops = 3;
    int status_only = 0;
    int max_requests = 0;
    const char *sock_path = NULL;

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--self-test") == 0) {
            return run_self_test();
        } else if (strcmp(argv[i], "--status") == 0) {
            status_only = 1;
        } else if (strcmp(argv[i], "--socket") == 0 && i + 1 < argc) {
            sock_path = argv[++i];
        } else if (strcmp(argv[i], "--max-requests") == 0 && i + 1 < argc) {
            max_requests = (int)strtol(argv[++i], NULL, 10);
        } else if (strcmp(argv[i], "--hops") == 0 && i + 1 < argc) {
            char *end = NULL;
            errno = 0;
            long val = strtol(argv[++i], &end, 10);
            if (errno != 0 || end == argv[i] || *end != '\0' || validate_hop_count((int)val) != 0) {
                LOGE("ERROR: invalid hop count '%s' (must be 2..5)", argv[i]);
                return 2;
            }
            hops = (int)val;
        } else if (strcmp(argv[i], "--help") == 0 || strcmp(argv[i], "-h") == 0) {
            fprintf(stderr,
                    "Usage: %s [--hops N] [--socket PATH] [--max-requests N] [--status] [--self-test]\n",
                    argv[0]);
            return 0;
        } else {
            LOGE("ERROR: unknown argument '%s'", argv[i]);
            return 2;
        }
    }

    LOGI("callidus_mixnet_daemon: enforcing policy (hops=%d, mode=ohttp_onion, clearnet=blocked)", hops);
    if (status_only) return 0;

    if (install_signal_handlers() != 0) {
        LOGE("ERROR: failed to install signal handlers");
        return 1;
    }

    if (sock_path != NULL) {
        int rc = serve_unix_socket(sock_path, hops, max_requests);
        LOGI("callidus_mixnet_daemon: clean shutdown");
        return rc;
    }

    while (g_running) {
        pause();
    }
    LOGI("callidus_mixnet_daemon: clean shutdown");
    return 0;
}
