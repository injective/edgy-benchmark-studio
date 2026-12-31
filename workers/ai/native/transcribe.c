// Feeds raw 16 kHz mono float audio to TinyASR and prints one JSON value per line.
#include <stdio.h>
#include "tinyasr.h"

static void drain(tinyasr_file *file) {
  const char *pieces;
  while ((pieces = tinyasr_file_next(file))) puts(pieces);
}

int main(int argc, char **argv) {
  if (argc != 5) {
    fprintf(stderr, "usage: transcribe model.tzf vad.onnx language audio.f32\n");
    return 2;
  }
  char error[512] = "";
  tinyasr_models *models = tinyasr_load_file(argv[1], argv[2], error, sizeof error);
  if (!models) {
    fprintf(stderr, "%s\n", error);
    return 1;
  }
  tinyasr_file *file = tinyasr_file_new(models, argv[3], 0, error, sizeof error);
  if (!file) {
    fprintf(stderr, "%s\n", error);
    return 1;
  }
  FILE *audio = fopen(argv[4], "rb");
  if (!audio) {
    perror(argv[4]);
    return 1;
  }
  static float chunk[16000 * 10];
  size_t samples;
  while ((samples = fread(chunk, sizeof *chunk, sizeof chunk / sizeof *chunk, audio))) {
    tinyasr_file_push(file, chunk, samples);
    drain(file);
    printf("{\"position\":%.2f}\n", tinyasr_file_position(file));
    fflush(stdout);
  }
  tinyasr_file_finish(file);
  drain(file);
  fclose(audio);
  tinyasr_file_free(file);
  tinyasr_free(models);
  return 0;
}
