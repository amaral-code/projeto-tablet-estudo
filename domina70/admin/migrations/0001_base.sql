-- Eventos com detalhes: apagados depois de 90 dias. Sem IP, sem identificador de pessoa, aparelho ou visita.
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  at INTEGER NOT NULL,        -- quando aconteceu, calculado pelo servidor
  received INTEGER NOT NULL,  -- quando chegou
  day TEXT NOT NULL,          -- dia em São Paulo
  country TEXT NOT NULL,
  platform TEXT NOT NULL,
  version TEXT NOT NULL,
  data TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX events_name ON events (name, received);

-- Somas por dia. É daqui que o painel lê.
CREATE TABLE counts (
  day TEXT NOT NULL,
  measure TEXT NOT NULL,
  country TEXT NOT NULL,
  platform TEXT NOT NULL,
  version TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, measure, country, platform, version)
) WITHOUT ROWID;

-- A soma acontece junto com a gravação: evento repetido não grava, então também não soma.
CREATE TRIGGER count_event AFTER INSERT ON events BEGIN
  INSERT INTO counts VALUES (NEW.day, NEW.name, NEW.country, NEW.platform, NEW.version, 1)
  ON CONFLICT DO UPDATE SET n = n + 1;
END;
CREATE TRIGGER count_active AFTER INSERT ON events
WHEN NEW.name = 'session_start' AND json_extract(NEW.data, '$.newDay') = 1 BEGIN
  INSERT INTO counts VALUES (NEW.day, 'active', NEW.country, NEW.platform, NEW.version, 1)
  ON CONFLICT DO UPDATE SET n = n + 1;
END;

-- Sinais de vida em blocos de 20 segundos.
CREATE TABLE pulses (slot INTEGER PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID;

-- Primeiros acessos por país, desde sempre. XX: o servidor não descobriu.
CREATE TABLE countries (code TEXT PRIMARY KEY, first_at INTEGER NOT NULL, n INTEGER NOT NULL) WITHOUT ROWID;

CREATE TABLE bugs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  place TEXT NOT NULL,
  fatal INTEGER NOT NULL,
  n INTEGER NOT NULL,
  version TEXT NOT NULL,      -- onde apareceu pela última vez
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'novo'
) WITHOUT ROWID;

-- Fila de avisos. O id diz do que se trata, então o mesmo aviso nunca entra duas vezes.
CREATE TABLE notices (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  at INTEGER NOT NULL,
  due INTEGER NOT NULL,
  sent INTEGER,
  tries INTEGER NOT NULL DEFAULT 0,
  result TEXT
) WITHOUT ROWID;
CREATE INDEX notices_due ON notices (sent, due);

CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  label TEXT NOT NULL,
  at INTEGER NOT NULL
) WITHOUT ROWID;

-- Preferências e marcas internas (último resumo, falhas seguidas do jogo...).
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;

-- Tudo que foi feito no painel.
CREATE TABLE log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, what TEXT NOT NULL, result TEXT NOT NULL);
