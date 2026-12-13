#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export PATH="$JAVA_HOME/bin:$PATH:$ANDROID_HOME/platform-tools"

npm run build
npx cap sync android

# Patch cordova plugins gradle if needed
PLUGINS_GRADLE="android/capacitor-cordova-android-plugins/build.gradle"
if [[ -f "$PLUGINS_GRADLE" ]]; then
  if grep -q "for (def func : cdvPluginPostBuildExtras)" "$PLUGINS_GRADLE" \
    && ! grep -q "ext.cdvPluginPostBuildExtras = \[\]" "$PLUGINS_GRADLE"; then
    python3 - <<'PY'
from pathlib import Path
p = Path('android/capacitor-cordova-android-plugins/build.gradle')
t = p.read_text()
n = "for (def func : cdvPluginPostBuildExtras) {"
f = "if (!project.hasProperty('cdvPluginPostBuildExtras')) {\n    ext.cdvPluginPostBuildExtras = []\n}\nfor (def func : cdvPluginPostBuildExtras) {"
if n in t and "ext.cdvPluginPostBuildExtras = []" not in t:
    p.write_text(t.replace(n, f, 1))
PY
  fi
fi

echo "sdk.dir=$ANDROID_HOME" > android/local.properties

# Ensure keystore
KS_DIR=android/keystore
mkdir -p "$KS_DIR"
KS="$KS_DIR/crowd-runner-upload.jks"
if [[ ! -f "$KS" ]]; then
  keytool -genkeypair -v -keystore "$KS" -alias crowdrunner -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass crowdrunner -keypass crowdrunner \
    -dname "CN=Crowd Runner, OU=Dev, O=CrowdRunner, L=Prague, ST=PR, C=CZ"
fi

# signing config in app/build.gradle if missing
APP_GRADLE=android/app/build.gradle
if ! grep -q crowdrunner "$APP_GRADLE"; then
  python3 - <<'PY'
from pathlib import Path
p = Path('android/app/build.gradle')
t = p.read_text()
if 'crowdrunner' in t:
    raise SystemExit
signing = '''
android {
    signingConfigs {
        release {
            storeFile file("../keystore/crowd-runner-upload.jks")
            storePassword "crowdrunner"
            keyAlias "crowdrunner"
            keyPassword "crowdrunner"
        }
    }
'''
# inject signingConfigs into existing android block and set release signingConfig
import re
if 'signingConfigs' not in t:
    t = t.replace('android {', '''android {
    signingConfigs {
        release {
            storeFile file("../keystore/crowd-runner-upload.jks")
            storePassword "crowdrunner"
            keyAlias "crowdrunner"
            keyPassword "crowdrunner"
        }
    }''', 1)
if 'signingConfig signingConfigs.release' not in t:
    t = t.replace(
        'buildTypes {\n        release {',
        'buildTypes {\n        release {\n            signingConfig signingConfigs.release',
        1,
    )
p.write_text(t)
print('patched signing')
PY
fi

# bump compileSdk if needed
python3 - <<'PY'
from pathlib import Path
for rel in ['android/app/build.gradle', 'android/variables.gradle']:
    p = Path(rel)
    if not p.exists():
        continue
    t = p.read_text()
    t2 = t.replace('compileSdkVersion = 34', 'compileSdkVersion = 36')
    t2 = t2.replace('compileSdk 34', 'compileSdk 36')
    t2 = t2.replace('targetSdkVersion = 34', 'targetSdkVersion = 36')
    t2 = t2.replace('targetSdk 34', 'targetSdk 36')
    if t2 != t:
        p.write_text(t2)
        print('updated sdk in', rel)
PY

cd android
./gradlew assembleRelease --no-daemon
cp -f app/build/outputs/apk/release/app-release.apk ../crowd-runner.apk
echo "APK -> $ROOT/crowd-runner.apk"
ls -lh ../crowd-runner.apk
