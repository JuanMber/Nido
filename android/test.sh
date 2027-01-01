#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/test
javac -encoding UTF-8 -d build/test android/java/es/nido/hogar/Version.java tests/VersionTest.java
java -ea -cp build/test es.nido.hogar.VersionTest
javac -encoding UTF-8 -d build/test android/java/es/nido/hogar/Local.java tests/LocalTest.java
java -ea -cp build/test es.nido.hogar.LocalTest
