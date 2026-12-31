#!/bin/sh
# Installs the transcription tools under ~/.local/share/edgy-studio/asr. Nothing global changes.
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
home=${TRANSCRIBE_HOME:-$HOME/.local/share/edgy-studio/asr}
export RUSTUP_HOME="$home/rust/rustup" CARGO_HOME="$home/rust/cargo"
mkdir -p "$home/bin" "$home/models"

echo '1/4 yt-dlp (github.com/yt-dlp/yt-dlp releases, checksum verified)'
if [ ! -x "$home/bin/yt-dlp" ]; then
  base=https://github.com/yt-dlp/yt-dlp/releases/latest/download
  curl -fL --proto '=https' -o "$home/bin/yt-dlp_macos" "$base/yt-dlp_macos"
  curl -fL --proto '=https' -o "$home/bin/SHA2-256SUMS" "$base/SHA2-256SUMS"
  (cd "$home/bin" && grep ' yt-dlp_macos$' SHA2-256SUMS | shasum -a 256 -c -)
  mv "$home/bin/yt-dlp_macos" "$home/bin/yt-dlp"
  chmod +x "$home/bin/yt-dlp"
fi

echo '2/4 Rust toolchain (rustup.rs, minimal profile)'
if [ ! -x "$CARGO_HOME/bin/cargo" ]; then
  curl -fsSL --proto '=https' https://sh.rustup.rs -o "$home/rustup-init.sh"
  sh "$home/rustup-init.sh" -y --no-modify-path --profile minimal
fi

echo '3/4 TinyASR library (github.com/dkaraush/tinyasr)'
if [ ! -f "$home/tinyasr/include/tinyasr.h" ]; then
  # The repository holds every language model (about 2 GB); fetch only the code.
  rm -rf "$home/tinyasr"
  git clone --depth 1 --filter=blob:none --sparse https://github.com/dkaraush/tinyasr "$home/tinyasr"
  git -C "$home/tinyasr" sparse-checkout set --no-cone '/*' '!/models/'
fi
(cd "$home/tinyasr" && "$CARGO_HOME/bin/cargo" build --release --features c-api)
clang -O2 -I "$home/tinyasr/include" "$repo/workers/ai/native/transcribe.c" \
  "$home/tinyasr/target/release/libtinyasr.a" -o "$home/bin/transcribe"

echo '4/4 Models (huggingface.co/TelegramMessenger/TinyASR)'
models=https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models
for name in en-ru-uk.tzf silero_vad.onnx; do
  [ -f "$home/models/$name" ] && continue
  curl -fL --proto '=https' -o "$home/models/$name.gz" "$models/$name.gz"
  gunzip -f "$home/models/$name.gz"
done
echo 'Transcription is ready.'
