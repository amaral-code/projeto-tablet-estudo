-- Nada aqui diz quem é a pessoa: e-mail e número do Google só existem embaralhados com uma chave secreta.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0,
  save TEXT,
  ops TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE logins (
  who TEXT PRIMARY KEY,
  player TEXT NOT NULL
);
CREATE INDEX logins_player ON logins (player);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_player ON sessions (player);
CREATE TABLE codes (
  who TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  expires INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  last INTEGER NOT NULL,
  since INTEGER NOT NULL,
  sent INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE mails (
  day TEXT PRIMARY KEY,
  n INTEGER NOT NULL
);
