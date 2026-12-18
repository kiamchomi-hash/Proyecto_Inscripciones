-- Normaliza los correos existentes y hace cumplir la regla en la base:
-- los correos se guardan en minúsculas y sin espacios, y la unicidad es por
-- correo normalizado + carrera (incluida la general con carrera_id NULL).
-- En producción la consulta previa dio 0 filas a normalizar y 0 duplicados.
UPDATE suscripciones_newsletter
   SET email = lower(trim(email))
 WHERE email <> lower(trim(email));

CREATE UNIQUE INDEX suscripciones_newsletter_email_carrera_norm
  ON suscripciones_newsletter(lower(trim(email)), ifnull(carrera_id, 0));

CREATE TRIGGER suscripciones_newsletter_email_norm_insert
BEFORE INSERT ON suscripciones_newsletter
WHEN NEW.email <> lower(trim(NEW.email))
BEGIN
  SELECT RAISE(ABORT, 'email no normalizado');
END;

CREATE TRIGGER suscripciones_newsletter_email_norm_update
BEFORE UPDATE OF email ON suscripciones_newsletter
WHEN NEW.email <> lower(trim(NEW.email))
BEGIN
  SELECT RAISE(ABORT, 'email no normalizado');
END;
