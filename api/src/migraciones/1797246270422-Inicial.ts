import { MigrationInterface, QueryRunner } from 'typeorm';

// Migración inicial: crea todas las tablas de KONOK en una base de datos vacía.
// La generó TypeORM comparando las entidades con una base vacía
// (npm run migracion:generar). En producción se ejecuta sola al arrancar
// la API, y TypeORM apunta en la tabla "migrations" que ya está hecha.

export class Inicial1797246270422 implements MigrationInterface {
  name = 'Inicial1797246270422';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Para generar los id con uuid_generate_v4()
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TABLE "usuarias" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying NOT NULL, "email" character varying NOT NULL, "horarioRevisadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "disponibleDesde" smallint NOT NULL DEFAULT '480', "disponibleHasta" smallint NOT NULL DEFAULT '1440', "pausada" boolean NOT NULL DEFAULT false, "avisoPropuestas" boolean NOT NULL DEFAULT true, "avisoNoPuede" boolean NOT NULL DEFAULT true, "avisoNuevaMiembro" boolean NOT NULL DEFAULT true, "avisoCaducidad" boolean NOT NULL DEFAULT true, "avisoRevisar" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_f31d65db57550167283b95fc30c" UNIQUE ("email"), CONSTRAINT "PK_0f4a5b757e38807112cfa3809ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "miembros" ("grupoId" uuid NOT NULL, "usuariaId" uuid NOT NULL, "color" character varying(7), CONSTRAINT "PK_bb9de8ca89cac92616ab143ad1f" PRIMARY KEY ("grupoId", "usuariaId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_55aeca2e38b60539e1c7c58c22" ON "miembros"  ("usuariaId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "grupos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying NOT NULL, "color" character varying(7) NOT NULL, "maxPersonas" smallint NOT NULL, "caducaEn" TIMESTAMP WITH TIME ZONE NOT NULL, "creadoraId" uuid NOT NULL, CONSTRAINT "PK_34de64ec8a5ecd99afb23b2bd62" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b1e488085886f2e914a12bd52d" ON "grupos"  ("creadoraId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."respuestas_valor_enum" AS ENUM('voy', 'no_puedo')`,
    );
    await queryRunner.query(
      `CREATE TABLE "respuestas" ("quedadaId" uuid NOT NULL, "usuariaId" uuid NOT NULL, "valor" "public"."respuestas_valor_enum" NOT NULL, CONSTRAINT "PK_217e1520652b5b693a15e726c6b" PRIMARY KEY ("quedadaId", "usuariaId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0a1a4eb199f4744b19bdf4e987" ON "respuestas"  ("usuariaId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "quedadas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fecha" date NOT NULL, "minutoInicio" smallint NOT NULL, "duracionMinutos" smallint NOT NULL, "lugar" character varying(80), "grupoId" uuid NOT NULL, "proponenteId" uuid NOT NULL, "creadaEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_2a2c445b61708366461e6d5a19" CHECK ("minutoInicio" + "duracionMinutos" <= 1440), CONSTRAINT "CHK_dcf059f59f645290b22c8aefdd" CHECK ("duracionMinutos" >= 30 AND "duracionMinutos" % 30 = 0), CONSTRAINT "CHK_0b3ac997c0c05780c51ca9ad24" CHECK ("minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0), CONSTRAINT "PK_3e84f69a83168a38548f67443b1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dd40b246ff3ac266904d0c1518" ON "quedadas"  ("proponenteId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_56dc4bfc3596a1f27375f84b77" ON "quedadas"  ("grupoId", "fecha") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."avisos_tipo_enum" AS ENUM('propuesta', 'cancelada', 'no_puede', 'nueva_miembro', 'caduca', 'revisar')`,
    );
    await queryRunner.query(
      `CREATE TABLE "avisos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "usuariaId" uuid NOT NULL, "tipo" "public"."avisos_tipo_enum" NOT NULL, "texto" character varying(120) NOT NULL, "detalle" character varying(160) NOT NULL, "grupoId" uuid, "quedadaId" uuid, "leido" boolean NOT NULL DEFAULT false, "creadoEn" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f5879845d8caa44151fd8747e21" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ceec0901b94e4acf3048906068" ON "avisos"  ("usuariaId", "creadoEn") `,
    );
    await queryRunner.query(
      `CREATE TABLE "invitaciones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "codigo" character varying NOT NULL, "caducaEn" TIMESTAMP WITH TIME ZONE NOT NULL, "anulada" boolean NOT NULL DEFAULT false, "grupoId" uuid NOT NULL, CONSTRAINT "UQ_bb107a75c1af4a0d301f70bbac8" UNIQUE ("codigo"), CONSTRAINT "PK_224c1573f98dbf3c1c825bc447f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b5d48d1627a57e0406454a78a0" ON "invitaciones"  ("grupoId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "actividades" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying NOT NULL, "color" character varying(7) NOT NULL, "usuariaId" uuid NOT NULL, CONSTRAINT "PK_03490866fef1c23456f0e289d9c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0550cfbca01f774a1fc54549e9" ON "actividades"  ("usuariaId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cambios_semana" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fecha" date NOT NULL, "minutoInicio" smallint NOT NULL, "actividadId" uuid, "usuariaId" uuid NOT NULL, CONSTRAINT "UQ_ea0cca39136615a60ad72cd2eec" UNIQUE ("usuariaId", "fecha", "minutoInicio"), CONSTRAINT "CHK_10c2c4fbba650e8eba42b28e00" CHECK ("minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0), CONSTRAINT "PK_176cbf1c4f643d4b43662f25e64" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_567f18ad0b5f6655b282ecc102" ON "cambios_semana"  ("actividadId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "franjas_ocupadas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "diaSemana" smallint NOT NULL, "minutoInicio" smallint NOT NULL, "actividadId" uuid NOT NULL, "usuariaId" uuid NOT NULL, CONSTRAINT "UQ_799d5f9f4e81730e651f1288bbc" UNIQUE ("usuariaId", "diaSemana", "minutoInicio"), CONSTRAINT "CHK_29359db36d4bc764957621492c" CHECK ("minutoInicio" BETWEEN 480 AND 1410 AND "minutoInicio" % 30 = 0), CONSTRAINT "CHK_70d4133f86fff7bbd49ca60c4f" CHECK ("diaSemana" BETWEEN 1 AND 7), CONSTRAINT "PK_9a3896f0dda5fa06c6ad1dbf53b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f42e10c3c85f1bafb2e7117567" ON "franjas_ocupadas"  ("actividadId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "miembros" ADD CONSTRAINT "FK_10131af5d339f57eb98e980717e" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "miembros" ADD CONSTRAINT "FK_55aeca2e38b60539e1c7c58c224" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "grupos" ADD CONSTRAINT "FK_b1e488085886f2e914a12bd52d2" FOREIGN KEY ("creadoraId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuestas" ADD CONSTRAINT "FK_3cc5dad97c12e78ed09e6d904be" FOREIGN KEY ("quedadaId") REFERENCES "quedadas"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuestas" ADD CONSTRAINT "FK_0a1a4eb199f4744b19bdf4e9872" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quedadas" ADD CONSTRAINT "FK_4cb8207cb233d7e2637b39aacd2" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quedadas" ADD CONSTRAINT "FK_dd40b246ff3ac266904d0c15185" FOREIGN KEY ("proponenteId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" ADD CONSTRAINT "FK_a42f616439b096b24deb327fe9a" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" ADD CONSTRAINT "FK_f906a1a953cff84564a80ed4c80" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" ADD CONSTRAINT "FK_5690676db42ea1a7d43cdc5e48b" FOREIGN KEY ("quedadaId") REFERENCES "quedadas"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "invitaciones" ADD CONSTRAINT "FK_b5d48d1627a57e0406454a78a04" FOREIGN KEY ("grupoId") REFERENCES "grupos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "actividades" ADD CONSTRAINT "FK_0550cfbca01f774a1fc54549e99" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambios_semana" ADD CONSTRAINT "FK_567f18ad0b5f6655b282ecc102c" FOREIGN KEY ("actividadId") REFERENCES "actividades"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambios_semana" ADD CONSTRAINT "FK_645e1d816a6a48a2f1184f58527" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD CONSTRAINT "FK_f42e10c3c85f1bafb2e71175675" FOREIGN KEY ("actividadId") REFERENCES "actividades"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD CONSTRAINT "FK_5b2a02c8a15969521654ad5a600" FOREIGN KEY ("usuariaId") REFERENCES "usuarias"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP CONSTRAINT "FK_5b2a02c8a15969521654ad5a600"`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP CONSTRAINT "FK_f42e10c3c85f1bafb2e71175675"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambios_semana" DROP CONSTRAINT "FK_645e1d816a6a48a2f1184f58527"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambios_semana" DROP CONSTRAINT "FK_567f18ad0b5f6655b282ecc102c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "actividades" DROP CONSTRAINT "FK_0550cfbca01f774a1fc54549e99"`,
    );
    await queryRunner.query(
      `ALTER TABLE "invitaciones" DROP CONSTRAINT "FK_b5d48d1627a57e0406454a78a04"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" DROP CONSTRAINT "FK_5690676db42ea1a7d43cdc5e48b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" DROP CONSTRAINT "FK_f906a1a953cff84564a80ed4c80"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avisos" DROP CONSTRAINT "FK_a42f616439b096b24deb327fe9a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quedadas" DROP CONSTRAINT "FK_dd40b246ff3ac266904d0c15185"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quedadas" DROP CONSTRAINT "FK_4cb8207cb233d7e2637b39aacd2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuestas" DROP CONSTRAINT "FK_0a1a4eb199f4744b19bdf4e9872"`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuestas" DROP CONSTRAINT "FK_3cc5dad97c12e78ed09e6d904be"`,
    );
    await queryRunner.query(
      `ALTER TABLE "grupos" DROP CONSTRAINT "FK_b1e488085886f2e914a12bd52d2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "miembros" DROP CONSTRAINT "FK_55aeca2e38b60539e1c7c58c224"`,
    );
    await queryRunner.query(
      `ALTER TABLE "miembros" DROP CONSTRAINT "FK_10131af5d339f57eb98e980717e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f42e10c3c85f1bafb2e7117567"`,
    );
    await queryRunner.query(`DROP TABLE "franjas_ocupadas"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_567f18ad0b5f6655b282ecc102"`,
    );
    await queryRunner.query(`DROP TABLE "cambios_semana"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0550cfbca01f774a1fc54549e9"`,
    );
    await queryRunner.query(`DROP TABLE "actividades"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b5d48d1627a57e0406454a78a0"`,
    );
    await queryRunner.query(`DROP TABLE "invitaciones"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ceec0901b94e4acf3048906068"`,
    );
    await queryRunner.query(`DROP TABLE "avisos"`);
    await queryRunner.query(`DROP TYPE "public"."avisos_tipo_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_56dc4bfc3596a1f27375f84b77"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_dd40b246ff3ac266904d0c1518"`,
    );
    await queryRunner.query(`DROP TABLE "quedadas"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0a1a4eb199f4744b19bdf4e987"`,
    );
    await queryRunner.query(`DROP TABLE "respuestas"`);
    await queryRunner.query(`DROP TYPE "public"."respuestas_valor_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b1e488085886f2e914a12bd52d"`,
    );
    await queryRunner.query(`DROP TABLE "grupos"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_55aeca2e38b60539e1c7c58c22"`,
    );
    await queryRunner.query(`DROP TABLE "miembros"`);
    await queryRunner.query(`DROP TABLE "usuarias"`);
  }
}
