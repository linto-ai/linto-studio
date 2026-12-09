#!/bin/sh
# Release bundle for the Play Store (npm run android:release, after
# app:sync). Gradle builds it unsigned; with ANDROID_KEYSTORE_FILE set,
# jarsigner signs it with the upload key and asks for the password itself,
# so it never goes through the shell history nor the environment.
#   ANDROID_KEYSTORE_FILE  path of the upload keystore (outside git)
#   ANDROID_KEY_ALIAS      alias of the key in it, "upload" by default
set -eu
cd "$(dirname "$0")"

UNSIGNED=linto-studio-release-unsigned.aab
SIGNED=linto-studio-release.aab

# A bundle left by an earlier build must not be taken for this one.
rm -f "$UNSIGNED" "$SIGNED"
./gradlew copyReleaseBundle

if [ -z "${ANDROID_KEYSTORE_FILE:-}" ]; then
  echo "ANDROID_KEYSTORE_FILE is not set: unsigned bundle android/$UNSIGNED" >&2
  exit 0
fi

jarsigner \
  -keystore "$ANDROID_KEYSTORE_FILE" \
  -signedjar "$SIGNED" \
  "$UNSIGNED" \
  "${ANDROID_KEY_ALIAS:-upload}"
rm "$UNSIGNED"
echo "Signed bundle: android/$SIGNED"
