-- Defense-in-depth Row Level Security (RLS) policies for Supabase PostgreSQL.
-- Server Drizzle client runs with the privileged DB role; enabling strict RLS protects
-- exposed public schema tables against direct Data API tampering.

-- Catalog tables: read-only for authenticated users
DO $$
DECLARE
  cat_tbl text;
  catalog_tables text[] := ARRAY[
    'subjects',
    'topics',
    'roadmaps',
    'roadmap_stages',
    'roadmap_modules',
    'roadmap_topics',
    'roadmap_dependencies',
    'achievements',
    'daily_challenges',
    'learning_resources',
    'projects',
    'project_milestones',
    'placement_tracks'
  ];
BEGIN
  FOREACH cat_tbl IN ARRAY catalog_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', cat_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', cat_tbl || '_select_authenticated', cat_tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (true)',
      cat_tbl || '_select_authenticated',
      cat_tbl
    );
  END LOOP;
END $$;

-- User profile (owner select / insert / update / delete)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "profiles_owner_select" ON profiles;
CREATE POLICY "profiles_owner_select" ON profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_owner_insert" ON profiles;
CREATE POLICY "profiles_owner_insert" ON profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_owner_update" ON profiles;
CREATE POLICY "profiles_owner_update" ON profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_owner_delete" ON profiles;
CREATE POLICY "profiles_owner_delete" ON profiles
  FOR DELETE TO authenticated USING ((select auth.uid()) = id);

-- Server-managed progression & audit tables: SELECT-only for authenticated clients
-- Prevents direct client tampering with XP, levels, achievements, or audit logs via Supabase Data API.
DO $$
DECLARE
  ro_tbl text;
  server_managed_tables text[] := ARRAY[
    'user_levels',
    'xp_transactions',
    'user_achievements',
    'user_daily_challenges',
    'task_history'
  ];
BEGIN
  FOREACH ro_tbl IN ARRAY server_managed_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', ro_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', ro_tbl || '_owner_all', ro_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', ro_tbl || '_owner_select', ro_tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO authenticated USING ((select auth.uid()) = user_id)',
      ro_tbl || '_owner_select',
      ro_tbl
    );
  END LOOP;
END $$;

-- User-owned workspace tables: strict owner check via (select auth.uid()) = user_id
DO $$
DECLARE
  tbl text;
  user_tables text[] := ARRAY[
    'user_preferences',
    'preparation_goals',
    'user_subjects',
    'user_topics',
    'syllabus_versions',
    'study_plans',
    'weekly_sprints',
    'study_days',
    'study_tasks',
    'study_sessions',
    'practice_records',
    'sprint_notes',
    'milestones',
    'notifications',
    'custom_themes',
    'user_roadmap_progress',
    'ai_conversations',
    'ai_messages',
    'generated_questions',
    'question_attempts',
    'saved_study_sheets',
    'flashcards',
    'flashcard_reviews',
    'user_saved_items',
    'user_project_progress',
    'mock_interviews'
  ];
BEGIN
  FOREACH tbl IN ARRAY user_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_owner_all', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id)',
      tbl || '_owner_all',
      tbl
    );
  END LOOP;
END $$;
