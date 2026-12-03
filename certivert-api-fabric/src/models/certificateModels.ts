import pool from '../config/database';

export interface Certificate {
  id: string;
  hash: string;
  issuerCode: string;
  examType?: string;
  examSession?: string;
  candidateNumber?: string;
  certificateNumber?: string;
  fullName?: string;
  dateOfBirth?: string;
  dateOfIssue?: string;
  resultsJson?: any;
  createdAt: Date;
}

/**
 * Save minimal certificate info off-chain (PostgreSQL)
 * If the ID exists, it updates hash and issuerCode
 */
export async function saveMinimalOffchain({
  id,
  hash,
  issuerCode,
}: {
  id: string;
  hash: string;
  issuerCode: string;
}): Promise<Certificate> {
  const sql = `
    INSERT INTO certificates (id, hash, "issuerCode")
    VALUES ($1, $2, $3)
    ON CONFLICT (id) DO UPDATE
      SET hash = EXCLUDED.hash,
          "issuerCode" = EXCLUDED."issuerCode"
    RETURNING id, hash, "issuerCode", "createdAt";
  `;
  const { rows } = await pool.query(sql, [id, hash, issuerCode]);
  return rows[0];
}

/**
 * Save full certificate info off-chain (all fields)
 */
export async function saveFullOffchain(fields: {
  id: string;
  hash: string;
  issuerCode: string;
  examType: string;
  examSession: string;
  candidateNumber: string;
  certificateNumber: string;
  fullName: string;
  dateOfBirth: string;
  dateOfIssue: string;
  resultsJson: any;
}): Promise<Certificate> {

  // ✅ Ensure it's valid JSON string for PostgreSQL
  const safeResults =
    typeof fields.resultsJson === 'string'
      ? fields.resultsJson
      : JSON.stringify(fields.resultsJson);

  const sql = `
    INSERT INTO certificates
      (id, hash, "issuerCode", "examType", "examSession", "candidateNumber",
       "certificateNumber", "fullName", "dateOfBirth", "dateOfIssue", "resultsJson")
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT (id) DO UPDATE
      SET hash = EXCLUDED.hash,
          "issuerCode" = EXCLUDED."issuerCode",
          "examType" = EXCLUDED."examType",
          "examSession" = EXCLUDED."examSession",
          "candidateNumber" = EXCLUDED."candidateNumber",
          "certificateNumber" = EXCLUDED."certificateNumber",
          "fullName" = EXCLUDED."fullName",
          "dateOfBirth" = EXCLUDED."dateOfBirth",
          "dateOfIssue" = EXCLUDED."dateOfIssue",
          "resultsJson" = EXCLUDED."resultsJson"
    RETURNING *;
  `;

  const values = [
    fields.id,
    fields.hash,
    fields.issuerCode,
    fields.examType,
    fields.examSession,
    fields.candidateNumber,
    fields.certificateNumber,
    fields.fullName,
    fields.dateOfBirth,
    fields.dateOfIssue,
    safeResults, // ✅ MUST be string
  ];

  const { rows } = await pool.query(sql, values);
  return rows[0];
}

/**
 * Get certificate off-chain by ID
 */
export async function getOffchainById(id: string): Promise<Certificate | null> {
  const { rows } = await pool.query(
    `SELECT * FROM certificates WHERE id = $1 LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Get certificate off-chain by hash
 */
export async function getOffchainByHash(hash: string): Promise<Certificate | null> {
  const { rows } = await pool.query(
    `SELECT * FROM certificates WHERE hash = $1 LIMIT 1`,
    [hash]
  );
  return rows[0] || null;
}