-- ════════════════════════════════════════════════════════════════════════════
-- Reordering goals ("My path": add, remove and reprioritise up to 4 goals).
--
-- user_goals has a partial unique index on (user_id, priority) for active
-- goals, so swapping two priorities row by row would collide. This function
-- takes the goals out of the index for a moment and writes the new order in
-- one transaction. Only the server (service role) may call it.
-- ════════════════════════════════════════════════════════════════════════════

create or replace function public.set_goal_order(p_user uuid, p_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare
  marker timestamptz := '1970-01-01'::timestamptz;   -- temporary, never a real archive time
  n int := coalesce(array_length(p_ids, 1), 0);
begin
  if n > 4 then raise exception 'at most 4 goals'; end if;
  if (select count(*) from user_goals where user_id = p_user and archived_at is null and id = any (p_ids)) <> n then
    raise exception 'unknown goal';
  end if;

  update user_goals set archived_at = marker where user_id = p_user and id = any (p_ids);
  for i in 1..n loop
    update user_goals set priority = i, archived_at = null where id = p_ids[i] and user_id = p_user;
  end loop;
end;
$$;

revoke all on function public.set_goal_order(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.set_goal_order(uuid, uuid[]) to service_role;
