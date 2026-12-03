CREATE TABLE "pc_preset_libraries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"document" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Preserve the original combined records as an archive. Copy appearance without hardware values.
INSERT INTO pc_preset_libraries (id, kind, name, document, revision, created_at, updated_at)
SELECT id, 'visual', name,
  (document - 'components') || jsonb_build_object(
    'layout', COALESCE(document->'layout', '"museum"'::jsonb),
    'componentColors', (SELECT jsonb_agg(item->'color' ORDER BY position)
      FROM jsonb_array_elements(document->'components') WITH ORDINALITY AS parts(item, position))
  ), revision, created_at, updated_at
FROM pc_presets;
--> statement-breakpoint
-- Empty design templates do not create empty hardware presets.
INSERT INTO pc_preset_libraries (kind, name, document, revision, created_at, updated_at)
SELECT 'hardware', name, jsonb_build_object(
  'version', 1, 'name', name,
  'components', (SELECT jsonb_agg(item - 'color' ORDER BY position)
    FROM jsonb_array_elements(document->'components') WITH ORDINALITY AS parts(item, position))
), revision, created_at, updated_at
FROM pc_presets
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(document->'components') item
  WHERE length(trim(item->>'value')) > 0 OR length(trim(item->>'details')) > 0);
