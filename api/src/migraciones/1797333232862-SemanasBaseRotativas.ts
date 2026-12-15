import { MigrationInterface, QueryRunner } from 'typeorm';

// Horario rotativo: cada franja dice de qué semana base es (A = 0 ... D = 3)
// y la usuaria guarda cuántas bases tiene y el lunes en que tocó la A.
// Las franjas que ya existían quedan en la A (DEFAULT 0): nada cambia
// para quien no rota.

export class SemanasBaseRotativas1797333232862 implements MigrationInterface {
  name = 'SemanasBaseRotativas1797333232862';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP CONSTRAINT "UQ_799d5f9f4e81730e651f1288bbc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuarias" ADD "numBases" smallint NOT NULL DEFAULT '1'`,
    );
    await queryRunner.query(`ALTER TABLE "usuarias" ADD "lunesBaseA" date`);
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD "base" smallint NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD CONSTRAINT "CHK_5fbebaf66a51e7a44869e76116" CHECK ("base" BETWEEN 0 AND 3)`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD CONSTRAINT "UQ_2bf4a957b200659dea87c343d37" UNIQUE ("usuariaId", "base", "diaSemana", "minutoInicio")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP CONSTRAINT "UQ_2bf4a957b200659dea87c343d37"`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP CONSTRAINT "CHK_5fbebaf66a51e7a44869e76116"`,
    );
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" DROP COLUMN "base"`,
    );
    await queryRunner.query(`ALTER TABLE "usuarias" DROP COLUMN "lunesBaseA"`);
    await queryRunner.query(`ALTER TABLE "usuarias" DROP COLUMN "numBases"`);
    await queryRunner.query(
      `ALTER TABLE "franjas_ocupadas" ADD CONSTRAINT "UQ_799d5f9f4e81730e651f1288bbc" UNIQUE ("diaSemana", "minutoInicio", "usuariaId")`,
    );
  }
}
