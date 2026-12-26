/*
 * Callidus OS — Isolated Profile Vault Daemon (callidus_vault_daemon)
 *
 * AOSP 15 hardened C11/POSIX starter daemon enforcing strict profile storage
 * boundaries between Personal, Work, and Burner cryptographic namespaces.
 * Prevents cross-profile path traversal and provides volatile memory zeroization.
 */
#define _POSIX_C_SOURCE 200809L

#include <errno.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#ifdef __ANDROID__
#include <android/log.h>
#define LOG_TAG "CallidusVault"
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

static void secure_zero(void *ptr, size_t len) {
    volatile uint8_t *p = (volatile uint8_t *)ptr;
    while (len--) {
        *p++ = 0;
    }
}

static int is_valid_profile(const char *profile) {
    return (strcmp(profile, "personal") == 0 ||
            strcmp(profile, "work") == 0 ||
            strcmp(profile, "burner") == 0);
}

static int is_safe_item_name(const char *name) {
    if (name == NULL || name[0] == '\0' || strlen(name) > 64) return 0;
    if (strstr(name, "..") != NULL) return 0;
    for (size_t i = 0; name[i] != '\0'; i++) {
        unsigned char c = (unsigned char)name[i];
        int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                 (c >= '0' && c <= '9') || c == '_' || c == '-' || c == '.';
        if (!ok) return 0;
    }
    return 1;
}

/* Resolves /data/callidus/vaults/<profile>/<item>.enc strictly inside the profile namespace. */
static int resolve_vault_path(const char *profile, const char *item, char *out, size_t out_cap) {
    if (!is_valid_profile(profile) || !is_safe_item_name(item)) {
        return -1;
    }
    int n = snprintf(out, out_cap, "/data/callidus/vaults/%s/%s.enc", profile, item);
    if (n < 0 || (size_t)n >= out_cap) {
        return -1;
    }
    return 0;
}

static int run_self_test(void) {
    char path[256];
    if (resolve_vault_path("personal", "notes_01", path, sizeof(path)) != 0 ||
        strcmp(path, "/data/callidus/vaults/personal/notes_01.enc") != 0) {
        LOGE("FAIL: valid personal vault path rejected");
        return 1;
    }
    if (resolve_vault_path("burner", "../personal/master", path, sizeof(path)) == 0) {
        LOGE("FAIL: cross-profile path traversal was not blocked!");
        return 1;
    }
    if (resolve_vault_path("root", "secret", path, sizeof(path)) == 0) {
        LOGE("FAIL: invalid profile namespace was accepted!");
        return 1;
    }
    uint8_t secret_key[32];
    memset(secret_key, 0xA5, sizeof(secret_key));
    secure_zero(secret_key, sizeof(secret_key));
    for (size_t i = 0; i < sizeof(secret_key); i++) {
        if (secret_key[i] != 0) {
            LOGE("FAIL: secure_zero did not wipe buffer");
            return 1;
        }
    }
    LOGI("PASS: callidus_vault_daemon self-test OK (isolation=enforced, zeroize=verified)");
    return 0;
}

int main(int argc, char **argv) {
    if (argc >= 2 && strcmp(argv[1], "--self-test") == 0) {
        return run_self_test();
    }
    if (argc == 4 && strcmp(argv[1], "--resolve") == 0) {
        char path[256];
        if (resolve_vault_path(argv[2], argv[3], path, sizeof(path)) != 0) {
            LOGE("DENY: invalid profile or unsafe vault item path");
            return 2;
        }
        printf("%s\n", path);
        return 0;
    }
    if (argc >= 2 && (strcmp(argv[1], "--help") == 0 || strcmp(argv[1], "-h") == 0)) {
        fprintf(stderr,
                "Usage: %s [--resolve <profile> <item>] [--self-test]\n",
                argv[0]);
        return 0;
    }

    struct sigaction sa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = handle_signal;
    sigemptyset(&sa.sa_mask);
    sigaction(SIGTERM, &sa, NULL);
    sigaction(SIGINT, &sa, NULL);

    LOGI("callidus_vault_daemon: ready (namespaces=personal,work,burner)");
    while (g_running) {
        pause();
    }
    LOGI("callidus_vault_daemon: clean shutdown");
    return 0;
}
