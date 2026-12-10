<?php
// Copy outside public web root, e.g. /etc/capybara-assistant/config.php.
// Set actual values privately; do not commit or serve the configured file.
return [
 'origin' => 'https://theloi.io.vn',
 'upstream' => 'https://gpt.theloi.io.vn/v1/chat/completions',
 // Alternative: https://claude.autozalo.store/v1/chat/completions
 'api_key' => '',
 'model' => '', // choose a model actually available on the selected gateway
 'max_tokens_field' => 'max_tokens', // verify gateway support; omit if unsupported
 'max_tokens' => 700,
 'ai_emotion' => true, // optional allowlisted presentation hint; no extra AI request
 'rate_db' => '/var/lib/capybara-assistant/rate.sqlite3',
 'rate_salt' => '', // random secret, >=24 characters
 'per_minute' => 4,
 'per_day' => 30,
 'global_day' => 200,
 'demo' => false,
];
