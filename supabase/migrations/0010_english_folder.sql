-- Put every English course in one "English" folder (folders = courses.category).
update courses set category = 'English'
where category = 'English & Communication' or slug = 'english';

select title, category from courses where published order by position;
