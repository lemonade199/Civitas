-- Civitas Audit Remediation Migration (HIGH-02: Bound public.rate_limits growth)

CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start
  ON public.rate_limits (window_start);

CREATE OR REPLACE FUNCTION public.prune_expired_rate_limits(
  p_older_than_seconds integer DEFAULT 300,
  p_batch_size integer DEFAULT 5000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cutoff timestamptz := now() - make_interval(secs => GREATEST(60, p_older_than_seconds));
  v_limit integer := GREATEST(1, LEAST(COALESCE(p_batch_size, 5000), 10000));
  v_deleted integer := 0;
BEGIN
  WITH expired AS (
    SELECT key
    FROM public.rate_limits
    WHERE window_start < v_cutoff
    ORDER BY window_start ASC
    LIMIT v_limit
  )
  DELETE FROM public.rate_limits rl
  USING expired e
  WHERE rl.key = e.key;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_expired_rate_limits(integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_rate_limits(integer, integer)
  TO service_role;

CREATE OR REPLACE FUNCTION public.check_rate_limit_atomic(
  p_key text,
  p_limit integer,
  p_window_seconds integer DEFAULT 60
)
RETURNS TABLE (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_window interval := make_interval(secs => GREATEST(1, p_window_seconds));
  v_row public.rate_limits%ROWTYPE;
  v_retry integer;
BEGIN
  -- Bounded opportunistic cleanup (~5% of calls) so IP-rotating scans cannot bloat rate_limits
  IF random() < 0.05 THEN
    PERFORM public.prune_expired_rate_limits(GREATEST(p_window_seconds * 2, 300), 500);
  END IF;

  INSERT INTO public.rate_limits (key, window_start, request_count)
  VALUES (p_key, v_now, 1)
  ON CONFLICT (key) DO UPDATE
  SET
    window_start = CASE
      WHEN public.rate_limits.window_start + v_window <= v_now THEN v_now
      ELSE public.rate_limits.window_start
    END,
    request_count = CASE
      WHEN public.rate_limits.window_start + v_window <= v_now THEN 1
      ELSE public.rate_limits.request_count + 1
    END
  RETURNING * INTO v_row;

  IF v_row.request_count > GREATEST(1, p_limit) THEN
    v_retry := GREATEST(
      1,
      CEIL(EXTRACT(EPOCH FROM (v_row.window_start + v_window - v_now)))::integer
    );
    RETURN QUERY SELECT false, 0, v_retry;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    true,
    GREATEST(0, GREATEST(1, p_limit) - v_row.request_count),
    0;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit_atomic(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_atomic(text, integer, integer)
  TO service_role;

-- MED-01: Ensure set_updated_at() retains SET search_path = public
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at = now();
  END IF;
  RETURN NEW;
END;
$$;
