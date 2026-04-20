-- Aktive ekstansyon nesè yo
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Verifye
SELECT extname FROM pg_extension
WHERE extname IN ('uuid-ossp', 'pgcrypto');
