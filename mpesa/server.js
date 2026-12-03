require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cors = require("cors");
const { Pool } = require("pg");   // PostgreSQL
const encrypt = require("./utils/encrypt");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORT = process.env.PORT || 5000;
const ORIGIN = process.env.ORIGIN;
const MERCHANT = process.env.MERCHANT_CODE;



const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

/* =========================
   STEP 1: GET SESSION
========================= */
async function getSession() {
    try {
        const encryptedApiKey = encrypt(process.env.API_KEY);

        const response = await axios.get(
            "https://openapi.m-pesa.com/openapi/ipg/v2/vodacomLES/getSession/",
            {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${encryptedApiKey}`,
                    "Origin": ORIGIN
                }
            }
        );

        console.log("SESSION RESPONSE:", response.data);

        return response.data.output_SessionID;

    } catch (err) {
        console.log("SESSION ERROR:", err.response?.data || err.message);
        throw err;
    }
}

/* =========================
   STEP 2: PAYMENT
========================= */
app.post("/pay", async (req, res) => {
    try {
        const { phone, amount, item } = req.body;

        if (!phone || !amount) {
            return res.status(400).json({ error: "Missing fields" });
        }

        // 1. Get session
        const sessionKey = await getSession();

        // 2. Encrypt session key
        const encryptedSession = encrypt(sessionKey);

        // 3. Payment request
        const response = await axios.post(
            "https://openapi.m-pesa.com/openapi/ipg/v2/vodacomLES/c2bPayment/singleStage/",
            {
                input_Amount: amount,
                input_Country: "LES",
                input_Currency: "LSL",
                input_CustomerMSISDN: phone,
                input_ServiceProviderCode: MERCHANT,
                input_ThirdPartyConversationID: req.body.conversationId,
                input_TransactionReference: "TX" + Date.now(),
                input_PurchasedItemsDesc: item || "Payment",
                input_CallbackURL: "https://eugonic-nonvoidable-dominque.ngrok-free.dev/payments/mpesa/callback"
            },
            {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${encryptedSession}`,
                    "Origin": ORIGIN
                }
            }
        );

        return res.json({
            success: true,
            data: response.data
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error.response?.data || error.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
app.post("/callback", (req, res) => {
    console.log("CALLBACK /callback");
    console.log(JSON.stringify(req.body, null, 2));

    res.status(200).json({ message: "OK" });
});

app.post("/payments/mpesa/callback", async (req, res) => {
    try {
        const data = req.body;
        console.log("🔥 MPESA CALLBACK HIT");
        console.log("CALLBACK RECEIVED:");
        console.log(JSON.stringify(data, null, 2));

        const resultCode = data.input_ResultCode;
        const conversationId = data.input_ThirdPartyConversationID;

        // 1. Save raw callback
        await pool.query(
            `INSERT INTO mpesa_callbacks
            (
                original_conversation_id,
                third_party_conversation_id,
                transaction_id,
                result_code,
                result_desc,
                raw_json
            )
            VALUES ($1,$2,$3,$4,$5,$6)`,
            [
                data.input_OriginalConversationID,
                data.input_ThirdPartyConversationID,
                data.input_TransactionID,
                data.input_ResultCode,
                data.input_ResultDesc,
                JSON.stringify(data)
            ]
        );

        // 2. ONLY proceed if payment SUCCESS
        if (resultCode !== "INS-0") {
            console.log("❌ Payment failed, stopping verification flow");
            return res.status(200).json({ message: "Payment failed" });
        }

        console.log("✅ Payment successful, starting verification flow");

        // 3. Get pending verification by conversation ID
        const pending = await pool.query(
            `SELECT * FROM pending_verifications
             WHERE "conversation_id" = $1
             ORDER BY id DESC LIMIT 1`,
            [conversationId]
        );

        if (pending.rows.length === 0) {
            console.log("⚠️ No pending verification found");
            return res.status(200).json({ message: "No pending verification found" });
        }

        const record = pending.rows[0];
        const hash = record.hash;

        
        const verifyResponse = await axios.post("http://localhost:5000/api/certificates/complete-verification", {
        hash
        });

        const result = verifyResponse.data.result;

        // 5. Store final result
        await pool.query(
            `UPDATE pending_verifications
             SET status = $1,
                 result = $2
             WHERE id = $3`,
            [
                result.valid ? "VERIFIED" : "INVALID",
                JSON.stringify(result),
                record.id
            ]
        );

        console.log("🎯 Verification completed and stored");

        res.status(200).json({
            message: "Verification completed",
            valid: result.valid
        });

    } catch (error) {
        console.log("DB ERROR:", error.message);

        res.status(500).json({
            error: "Failed to process callback"
        });
    }
});

app.get("/verification/status/:conversationId", async (req, res) => {
    try {
        const conversationId = req.params.conversationId;

        const result = await pool.query(
            `SELECT * FROM pending_verifications
             WHERE "conversation_id" = $1
             ORDER BY id DESC LIMIT 1`,
            [conversationId]
        );

        if (result.rows.length === 0) {
            return res.json({
                status: "NOT_FOUND",
                message: "No verification record found"
            });
        }

        const record = result.rows[0];

        return res.json({
            status: record.status,
            result: record.result ? JSON.parse(record.result) : null,
            hash: record.hash
        });

    } catch (error) {
        console.log("STATUS ERROR:", error.message);

        res.status(500).json({
            error: "Failed to fetch verification status"
        });
    }
});