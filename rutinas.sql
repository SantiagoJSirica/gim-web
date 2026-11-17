-- Paso 5: rutinas y registro de entrenamientos.
-- Ejecutar UNA vez en TiDB. No modifica las tablas existentes.
USE GimnasioDB;

CREATE TABLE Rutinas (
  IdRutina INT AUTO_INCREMENT PRIMARY KEY,
  IdSocio INT NOT NULL,
  Nombre VARCHAR(80) NOT NULL,
  Respuestas JSON NOT NULL,
  Plan JSON NOT NULL,
  Activa TINYINT(1) NOT NULL DEFAULT 0,
  FechaCreacion DATETIME NOT NULL,
  INDEX idx_rutinas_socio (IdSocio),
  FOREIGN KEY (IdSocio) REFERENCES Socios(IdSocio) ON DELETE CASCADE
);

CREATE TABLE RegistrosEntreno (
  IdRegistro INT AUTO_INCREMENT PRIMARY KEY,
  IdSocio INT NOT NULL,
  IdRutina INT NULL,
  Dia INT NOT NULL,
  EjercicioId VARCHAR(60) NOT NULL,
  Fecha DATE NOT NULL,
  Serie INT NOT NULL,
  Peso DECIMAL(6,2) NOT NULL,
  Reps INT NOT NULL,
  FechaCreacion DATETIME NOT NULL,
  INDEX idx_registros_socio_fecha (IdSocio, Fecha),
  INDEX idx_registros_ejercicio (IdSocio, EjercicioId, Fecha),
  FOREIGN KEY (IdSocio) REFERENCES Socios(IdSocio) ON DELETE CASCADE,
  FOREIGN KEY (IdRutina) REFERENCES Rutinas(IdRutina) ON DELETE SET NULL
);
