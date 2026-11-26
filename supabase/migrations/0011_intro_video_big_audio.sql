-- Course picture can be a photo or a YouTube video (the video plays on the course page).
alter table courses add column if not exists intro_youtube_id text;

-- Audio chapters up to 200 MB (needs Supabase Pro: the Free plan caps every upload at 50 MB).
update storage.buckets set file_size_limit = 209715200 where id = 'audio';

select 'intro videos and 200 MB audio ready' as status;
