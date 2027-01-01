#!/usr/bin/env bash
set -euo pipefail
mkdir -p build/lib
fetch(){
  local path=$1 hash=$2 file=build/lib/${1##*/}
  if [[ ! -f $file ]]; then
    curl -fsSL "https://repo.maven.apache.org/maven2/$path" -o "$file"
  fi
  echo "$hash  $file" | sha256sum -c -
}
fetch org/java-websocket/Java-WebSocket/1.6.0/Java-WebSocket-1.6.0.jar eae29213e4f16515639c28957200f011b3967fffcada1962cf0255d24919c22f
fetch org/slf4j/slf4j-api/2.0.17/slf4j-api-2.0.17.jar 7b751d952061954d5abfed7181c1f645d336091b679891591d63329c622eb832
fetch org/slf4j/slf4j-nop/2.0.17/slf4j-nop-2.0.17.jar 3716f83649ec66161a2edefd4f49df34d1dd1c51cdcf941996c6987260f0a829
