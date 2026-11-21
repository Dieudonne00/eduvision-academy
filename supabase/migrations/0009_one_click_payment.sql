-- EduVision Academy - one-click "I have paid"; admins fill in / correct the details
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- Student: "I have paid". Transaction ID and phone are optional now;
-- the phone defaults to the one on the student's profile.
create or replace function public.submit_payment(
  p_course_id uuid, p_transaction_id text default '', p_payer_phone text default '', p_payer_name text default ''
) returns payments language plpgsql security definer set search_path = public as $$
declare
  v_course  courses;
  v_txid    text := upper(regexp_replace(coalesce(p_transaction_id, ''), '\s', '', 'g'));
  v_phone   text := btrim(coalesce(p_payer_phone, ''));
  v_fee     numeric;
  v_row     payments;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;

  select * into v_course from courses where id = p_course_id and published;
  if not found then raise exception 'Course not found.'; end if;
  if v_course.price is null then raise exception 'The fee for this course is not set yet. Please contact us.'; end if;
  if v_course.price = 0 then raise exception 'This course is free. No payment needed.'; end if;
  if not exists (select 1 from lessons l join modules m on m.id = l.module_id where m.course_id = p_course_id) then
    raise exception 'This course is coming soon. Payment opens when the first chapters are ready.';
  end if;

  if exists (select 1 from enrollments where user_id = auth.uid() and course_id = p_course_id and status = 'active') then
    raise exception 'You are already enrolled in this course.';
  end if;
  if exists (select 1 from payments where user_id = auth.uid() and course_id = p_course_id and status = 'submitted') then
    raise exception 'We already received your payment notice for this course and are checking it.';
  end if;
  if v_txid <> '' and v_txid !~ '^[A-Z0-9.\-]{6,40}$' then
    raise exception 'Please enter the transaction ID exactly as it appears in your MoMo SMS.';
  end if;
  if v_phone = '' then
    select coalesce(phone, '') into v_phone from profiles where id = auth.uid();
  end if;

  insert into enrollments (user_id, course_id, status) values (auth.uid(), p_course_id, 'pending')
  on conflict (user_id, course_id) do update
    set status = case when enrollments.status = 'cancelled' then 'pending' else enrollments.status end;

  v_fee := coalesce(registration_fee_due(), 0);

  begin
    insert into payments (user_id, course_id, method, amount, registration_fee, currency, payer_phone, payer_name, transaction_id)
    values (auth.uid(), p_course_id, 'momo', v_course.price + v_fee, v_fee, v_course.currency,
            v_phone, btrim(coalesce(p_payer_name, '')), v_txid)
    returning * into v_row;
  exception when unique_violation then
    raise exception 'This transaction ID has already been used. Please check your MoMo SMS.';
  end;

  return v_row;
end;
$$;

-- Admin: fill in or correct what was received before approving
create or replace function public.update_payment_details(
  p_payment_id uuid, p_transaction_id text, p_payer_phone text, p_amount numeric, p_admin_note text
) returns payments language plpgsql security definer set search_path = public as $$
declare
  v_row payments;
  v_txid text := upper(regexp_replace(coalesce(p_transaction_id, ''), '\s', '', 'g'));
begin
  if not is_admin() then raise exception 'Only admins can edit payments.'; end if;
  if p_amount is not null and p_amount < 0 then raise exception 'The amount cannot be negative.'; end if;

  begin
    update payments set
      transaction_id = v_txid,
      payer_phone = btrim(coalesce(p_payer_phone, '')),
      amount = coalesce(p_amount, amount),
      admin_note = btrim(coalesce(p_admin_note, ''))
    where id = p_payment_id
    returning * into v_row;
  exception when unique_violation then
    raise exception 'That transaction ID is already recorded on another payment.';
  end;
  if not found then raise exception 'Payment not found.'; end if;
  return v_row;
end;
$$;

revoke all on function public.submit_payment(uuid, text, text, text) from public, anon;
grant execute on function public.submit_payment(uuid, text, text, text) to authenticated;
revoke all on function public.update_payment_details(uuid, text, text, numeric, text) from public, anon;
grant execute on function public.update_payment_details(uuid, text, text, numeric, text) to authenticated;

select 'one-click payments ready' as status;
