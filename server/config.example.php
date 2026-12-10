<?php
// Copy outside public web root, e.g. /etc/capybara-assistant/config.php.
// Set actual values privately; do not commit or serve the configured file.
return [
 'origin' => 'https://theloi.io.vn',
 'upstream' => 'https://claude.autozalo.store/v1/chat/completions',
 'api_key' => '', // set dedicated key outside public webroot
 'model' => 'claude-haiku-4-5-20251001',
 'max_tokens_field' => 'max_tokens',
 'max_tokens' => 800,
 'ai_emotion' => true, // optional allowlisted presentation hint; no extra AI request
 'rate_db' => '/var/lib/capybara-assistant/rate.sqlite3',
 'rate_salt' => '', // random secret, >=24 characters
 'per_minute' => 6,
 'per_day' => 45,
 'global_day' => 300,
 'demo' => false,
];
