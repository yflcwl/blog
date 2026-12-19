CREATE FULLTEXT INDEX ft_post_search ON post (title, excerpt, content_md) WITH PARSER ngram;
