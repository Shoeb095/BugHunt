-- Usernames are permanent: refuse any UPDATE that changes users.username (case changes included),
-- no matter which code path or tool issues it.
CREATE TRIGGER IF NOT EXISTS trg_users_username_immutable
BEFORE UPDATE OF username ON users
FOR EACH ROW
WHEN (NEW.username COLLATE BINARY) IS NOT (OLD.username COLLATE BINARY)
BEGIN
  SELECT RAISE(ABORT, 'Username cannot be changed once created');
END;
