CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  -- Rounded to about 1 km before it is stored. Exact addresses are never collected.
  lat           numeric(5, 2) NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng           numeric(6, 2) NOT NULL CHECK (lng BETWEEN -180 AND 180),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TYPE offer_kind AS ENUM ('vegetable', 'fruit', 'animal');

CREATE TABLE offers (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  title       text NOT NULL,
  quantity    text NOT NULL,
  description text NOT NULL,
  wants       text NOT NULL,
  kind        offer_kind NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX offers_newest ON offers (created_at DESC, id DESC);
CREATE INDEX offers_owner ON offers (owner_id);

CREATE TABLE messages (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  offer_id    bigint NOT NULL REFERENCES offers ON DELETE CASCADE,
  sender_id   bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  receiver_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (sender_id <> receiver_id)
);
CREATE INDEX messages_sender ON messages (sender_id, id);
CREATE INDEX messages_receiver ON messages (receiver_id, id);
